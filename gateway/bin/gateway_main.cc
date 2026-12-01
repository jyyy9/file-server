// ── Gateway 微服务进程 ───────────────────────────────────────────
// 不直接操作数据库/磁盘，通过 RPC 调用下游服务
// 控制面: RPC (ZooKeeper 发现)
// 数据面: TCP 直传 (文件上传/下载 chunk)

#include <iostream>
#include <csignal>
#include <map>
#include <memory>
#include <mutex>
#include <muduo/net/EventLoop.h>
#include <muduo/net/InetAddress.h>

#include "gateway/network/tcp_server_wrapper.h"
#include "gateway/handler/business_processor.h"
#include "gateway/handler/request_router.h"
#include "gateway/handler/task.h"

#include "rpc/rpc_client.h"
#include "rpc/zk_client.h"

#include "common/logger.h"
#include "common/common.h"

using namespace fileserver;
using namespace fileserver::gateway::network;
using namespace fileserver::gateway::handler;

muduo::net::EventLoop* g_loop = nullptr;

// ── RPC 服务发现 ─────────────────────────────────────────────────
class ServiceDiscovery {
public:
    ServiceDiscovery(rpc::ZkClient* zk) : zk_(zk) {}

    // 获取一个可用的 UserService 地址
    std::string GetUserService() {
        auto nodes = zk_->Discover("/FileServer/UserService");
        if (nodes.empty()) return "127.0.0.1:9001";  // fallback
        return nodes[0];  // 简单策略: 取第一个
    }

    std::string GetFileService() {
        auto nodes = zk_->Discover("/FileServer/FileService");
        if (nodes.empty()) return "127.0.0.1:9002";
        return nodes[0];
    }

    std::string GetStorageService() {
        auto nodes = zk_->Discover("/FileServer/StorageService");
        if (nodes.empty()) return "127.0.0.1:9003";
        return nodes[0];
    }

private:
    rpc::ZkClient* zk_;
};

// ── 解析地址 "ip:port" ──────────────────────────────────────────
static std::pair<std::string,int> ParseAddr(const std::string& addr) {
    auto pos = addr.find(':');
    if (pos == std::string::npos) return {addr, 9001};
    return {addr.substr(0, pos), std::stoi(addr.substr(pos+1))};
}

// ── RPC 连接池：每个下游服务复用一个长连接客户端 ──────────────────
// 早期实现每次请求都新建/销毁 RpcClient（内含独立 EventLoop 线程），
// 析构与回调并发会导致段错误；改为常驻客户端 + 断线重连。
static std::mutex g_rpc_pool_mutex;
static std::map<std::string, std::shared_ptr<rpc::RpcClient>> g_rpc_pool;

static std::shared_ptr<rpc::RpcClient> GetRpcClient(ServiceDiscovery& sd,
                                                     const std::string& service) {
    {
        std::lock_guard<std::mutex> lock(g_rpc_pool_mutex);
        auto it = g_rpc_pool.find(service);
        if (it != g_rpc_pool.end() && it->second->IsConnected()) return it->second;
    }

    std::string addr;
    if (service == "UserService")      addr = sd.GetUserService();
    else if (service == "FileService") addr = sd.GetFileService();
    else                               addr = sd.GetStorageService();

    auto endpoint = ParseAddr(addr);
    auto client = std::make_shared<rpc::RpcClient>();
    if (!client->Connect(endpoint.first, endpoint.second)) {
        LOG_WARNING("连接 " + service + " 失败: " + addr);
        return nullptr;
    }

    {
        std::lock_guard<std::mutex> lock(g_rpc_pool_mutex);
        g_rpc_pool[service] = client;
    }
    return client;
}

// ── 调用远程 RPC ─────────────────────────────────────────────────
static nlohmann::json CallRpc(ServiceDiscovery& sd,
                                const std::string& service,
                                const std::string& method,
                                const nlohmann::json& args,
                                const std::string& binary = "") {
    auto client = GetRpcClient(sd, service);
    if (!client) return {{"code", -1}, {"msg", "无法连接 " + service}};
    return client->Call(method, args, 5000, binary);
}

// ── 调用远程 RPC（返回 JSON + 二进制，用于下载）────────────────────
static std::pair<nlohmann::json, std::string> CallRpcBinary(ServiceDiscovery& sd,
                                const std::string& service,
                                const std::string& method,
                                const nlohmann::json& args,
                                const std::string& binary = "") {
    auto client = GetRpcClient(sd, service);
    if (!client) {
        return {nlohmann::json{{"code", -1}, {"msg", "无法连接 " + service}}, std::string()};
    }
    return client->CallBinary(method, args, 5000, binary);
}

// ── 辅助 ─────────────────────────────────────────────────────────
static protocol::Message MakeResponse(const protocol::Message& req,
                                       int code, const std::string& msg,
                                       const nlohmann::json& data = {},
                                       const std::string& binary = "") {
    protocol::Message resp;
    resp.header.msg_type   = static_cast<uint32_t>(protocol::MessageType::kResponse);
    resp.header.request_id = req.header.request_id;
    nlohmann::json j;
    j["code"] = code;
    j["msg"]  = msg;
    if (!data.empty()) j["data"] = data;
    resp.SetJson(j);
    resp.binary_data = binary;
    resp.header.data_length = static_cast<uint32_t>(binary.size());
    return resp;
}

// ── Token 提取 ────────────────────────────────────────────────────
static int64_t VerifyToken(ServiceDiscovery& sd, const std::string& token) {
    if (token.empty()) return -1;
    auto r = CallRpc(sd, "UserService", "VerifyToken", {{"token", token}});
    return r.value("user_id", 0LL);
}

// ═══════════════════════════════════════════════════════════════════
int main() {
    Logger::Instance().SetLevel(LogLevel::kDebug);

    // ── ZooKeeper（环境变量优先，未设置时用默认值）──────────────
    const std::string zk_hosts = GetEnv("FS_ZK_HOSTS", "127.0.0.1:2181");
    rpc::ZkClient zk(zk_hosts);
    if (!zk.Connect()) {
        LOG_WARNING("ZooKeeper 连接失败，使用默认地址");
    }
    ServiceDiscovery sd(&zk);

    // ── 路由 ─────────────────────────────────────────────────────
    RequestRouter router;

    router.Register("register", [&](const protocol::Message& req) {
        auto j = req.GetJson();
        auto r = CallRpc(sd, "UserService", "Register", j);
        return MakeResponse(req, r.value("code", -1),
                            r.value("msg", ""), r);
    });

    router.Register("login", [&](const protocol::Message& req) {
        auto j = req.GetJson();
        auto r = CallRpc(sd, "UserService", "Login", j);
        return MakeResponse(req, r.value("code", -1),
                            r.value("msg", ""), r);
    });

    // 手机号登录：信任桥接层已完成短信验证（短信为模拟，验证码打印在桥接日志）。
    // 注意：此路由无密码，若网关直接暴露公网，任何人可绕过验证码登录任意已注册手机号。
    router.Register("login_email", [&](const protocol::Message& req) {
        auto j = req.GetJson();
        auto r = CallRpc(sd, "UserService", "LoginByEmail", j);
        return MakeResponse(req, r.value("code", -1), r.value("msg", ""), r);
    });

    router.Register("login_phone", [&](const protocol::Message& req) {
        auto j = req.GetJson();
        auto r = CallRpc(sd, "UserService", "LoginByPhone", j);
        return MakeResponse(req, r.value("code", -1),
                            r.value("msg", ""), r);
    });

    router.Register("profile", [&](const protocol::Message& req) {
        auto j = req.GetJson();
        int64_t uid = VerifyToken(sd, j.value("token", ""));
        if (uid <= 0) return MakeResponse(req, -1, "认证失败");
        auto r = CallRpc(sd, "UserService", "GetProfile", {{"user_id", uid}});
        return MakeResponse(req, r.value("code", -1), r.value("msg", ""), r);
    });

    router.Register("update_phone", [&](const protocol::Message& req) {
        auto j = req.GetJson();
        int64_t uid = VerifyToken(sd, j.value("token", ""));
        if (uid <= 0) return MakeResponse(req, -1, "认证失败");
        auto r = CallRpc(sd, "UserService", "UpdatePhone",
                          {{"user_id", uid}, {"phone", j.value("phone","")}});
        return MakeResponse(req, r.value("code", -1), r.value("msg", ""), r);
    });

    router.Register("update_email", [&](const protocol::Message& req) {
        auto j = req.GetJson();
        int64_t uid = VerifyToken(sd, j.value("token", ""));
        if (uid <= 0) return MakeResponse(req, -1, "认证失败");
        auto r = CallRpc(sd, "UserService", "UpdateEmail",
                          {{"user_id", uid}, {"email", j.value("email","")}});
        return MakeResponse(req, r.value("code", -1), r.value("msg", ""), r);
    });

    router.Register("update_username", [&](const protocol::Message& req) {
        auto j = req.GetJson();
        int64_t uid = VerifyToken(sd, j.value("token", ""));
        if (uid <= 0) return MakeResponse(req, -1, "认证失败");
        auto r = CallRpc(sd, "UserService", "UpdateUsername",
                          {{"user_id", uid}, {"username", j.value("username","")}});
        return MakeResponse(req, r.value("code", -1), r.value("msg", ""), r);
    });

    router.Register("upload_start", [&](const protocol::Message& req) {
        auto j = req.GetJson();
        int64_t uid = VerifyToken(sd, j.value("token", ""));
        if (uid <= 0) return MakeResponse(req, -1, "认证失败");

        nlohmann::json args;
        args["user_id"] = uid;
        args["filename"] = j["filename"];
        args["filesize"] = j["filesize"];
        args["md5"] = j["md5"];
        auto r = CallRpc(sd, "FileService", "UploadStart", args);
        return MakeResponse(req, r.value("code", -1),
                            r.value("msg", ""), r);
    });

    router.Register("upload_data", [&](const protocol::Message& req) {
        auto j = req.GetJson();
        int64_t uid = VerifyToken(sd, j.value("token", ""));
        if (uid <= 0) return MakeResponse(req, -1, "认证失败");

        const int64_t offset = j.value("offset", 0LL);
        const int64_t size = static_cast<int64_t>(req.binary_data.size());
        nlohmann::json args = {{"file_id", j.at("file_id")}, {"user_id", uid},
                               {"offset", offset}, {"size", size}};
        auto prepared = CallRpc(sd, "FileService", "PrepareUploadChunk", args);
        if (prepared.value("code", -1) != 0)
            return MakeResponse(req, prepared.value("code", -1), prepared.value("msg", "上传校验失败"));

        if (offset + size <= prepared.value("upload_size", 0LL))
            return MakeResponse(req, 0, "ok", {{"written", size}, {"upload_size", prepared.at("upload_size")}});

        auto written = CallRpc(sd, "StorageService", "WriteChunk",
            {{"filepath", prepared.at("filepath")}, {"user_id", uid},
             {"offset", offset}, {"size", size}}, req.binary_data);
        if (written.value("code", -1) != 0 || written.value("written", -1LL) != size)
            return MakeResponse(req, -1, written.value("msg", "存储写入失败"));

        auto confirmed = CallRpc(sd, "FileService", "ConfirmUploadChunk", args);
        if (confirmed.value("code", -1) != 0)
            return MakeResponse(req, confirmed.value("code", -1), confirmed.value("msg", "进度确认失败"));
        return MakeResponse(req, 0, "ok", {{"written", size}, {"upload_size", confirmed.at("upload_size")}});
    });

    router.Register("upload_finalize", [&](const protocol::Message& req) {
        auto j = req.GetJson();
        int64_t uid = VerifyToken(sd, j.value("token", ""));
        if (uid <= 0) return MakeResponse(req, -1, "认证失败");
        auto r = CallRpc(sd, "FileService", "UploadFinalize",
                          {{"file_id",j["file_id"]},{"user_id",uid}});
        return MakeResponse(req, r.value("code", -1),
                            r.value("msg", ""), r);
    });

    router.Register("download", [&](const protocol::Message& req) {
        auto j = req.GetJson();
        int64_t uid = VerifyToken(sd, j.value("token", ""));
        if (uid <= 0) return MakeResponse(req, -1, "认证失败");
        auto r = CallRpc(sd, "FileService", "GetFileInfo",
                          {{"file_id",j["file_id"]}});
        return MakeResponse(req, r.value("code", -1),
                            r.value("msg", ""), r);
    });

    router.Register("download_chunk", [&](const protocol::Message& req) {
        auto j = req.GetJson();
        int64_t uid = VerifyToken(sd, j.value("token", ""));
        if (uid <= 0) return MakeResponse(req, -1, "认证失败");
        // 用 file_id 从 FileService 解析 filepath，再交给 StorageService 读取
        auto info = CallRpc(sd, "FileService", "GetFileInfo", {{"file_id", j["file_id"]}});
        if (info.value("code", -1) != 0)
            return MakeResponse(req, info.value("code", -1), info.value("msg", "文件不存在"));
        auto r = CallRpcBinary(sd, "StorageService", "ReadChunk",
                               {{"filepath", info["filepath"]},
                                {"offset",j["offset"]},{"size",j["size"]}});
        if (r.first.value("code", -1) != 0)
            return MakeResponse(req, r.first.value("code", -1), r.first.value("msg", "读取失败"));
        return MakeResponse(req, 0, "ok", r.first, r.second);
    });

    router.Register("list", [&](const protocol::Message& req) {
        auto j = req.GetJson();
        int64_t uid = VerifyToken(sd, j.value("token", ""));
        if (uid <= 0) return MakeResponse(req, -1, "认证失败");
        auto r = CallRpc(sd, "FileService", "QueryFiles", {{"user_id",uid}});
        return MakeResponse(req, 0, "ok", r);
    });

    router.Register("delete", [&](const protocol::Message& req) {
        auto j = req.GetJson();
        int64_t uid = VerifyToken(sd, j.value("token", ""));
        if (uid <= 0) return MakeResponse(req, -1, "认证失败");
        auto r = CallRpc(sd, "FileService", "Delete",
                          {{"file_id",j["file_id"]},{"user_id",uid}});
        return MakeResponse(req, r.value("code", -1),
                            r.value("msg", ""), r);
    });

    router.Register("list_deleted", [&](const protocol::Message& req) {
        auto j = req.GetJson();
        int64_t uid = VerifyToken(sd, j.value("token", ""));
        if (uid <= 0) return MakeResponse(req, -1, "认证失败");
        auto r = CallRpc(sd, "FileService", "ListDeleted", {{"user_id",uid}});
        return MakeResponse(req, r.value("code", -1), r.value("msg", ""), r);
    });

    router.Register("restore", [&](const protocol::Message& req) {
        auto j = req.GetJson();
        int64_t uid = VerifyToken(sd, j.value("token", ""));
        if (uid <= 0) return MakeResponse(req, -1, "认证失败");
        auto r = CallRpc(sd, "FileService", "Restore",
                          {{"file_id",j["file_id"]},{"user_id",uid}});
        return MakeResponse(req, r.value("code", -1), r.value("msg", ""), r);
    });

    router.Register("purge", [&](const protocol::Message& req) {
        auto j = req.GetJson();
        int64_t uid = VerifyToken(sd, j.value("token", ""));
        if (uid <= 0) return MakeResponse(req, -1, "认证失败");
        auto r = CallRpc(sd, "FileService", "Purge",
                          {{"file_id",j["file_id"]},{"user_id",uid}});
        return MakeResponse(req, r.value("code", -1), r.value("msg", ""), r);
    });

    // ── 网络层 ──────────────────────────────────────────────────
    muduo::net::EventLoop loop;
    g_loop = &loop;
    const std::string bind_host = GetEnv("FS_BIND_HOST", "127.0.0.1");
    const std::string service_key = GetEnv("FS_SERVICE_KEY", "");
    TcpServerWrapper server(&loop, muduo::net::InetAddress(bind_host, kDefaultPort),
                             "Gateway", 4);
    ThreadPool pool(8);
    BusinessProcessor processor(&pool);
    processor.SetTaskHandler([&router, &service_key](NetworkTask& task, int64_t) {
        protocol::Message response;
        auto j = task.request.GetJson();
        if (!service_key.empty() && j.value("service_key", "") != service_key) {
            LOG_WARNING("拒绝未携带正确服务密钥的请求: cmd=" + j.value("cmd", ""));
            response.header.msg_type =
                static_cast<uint32_t>(protocol::MessageType::kResponse);
            response.header.request_id = task.request.header.request_id;
            nlohmann::json err;
            err["code"] = -3;
            err["msg"]  = "服务密钥校验失败";
            response.SetJson(err);
        } else {
            response = router.Route(task.request);
        }
        std::string wire = protocol::Encoder::Encode(response);
        if (task.conn && task.conn->connected())
            task.conn->send(wire);
    });
    server.SetMessageCallback(processor.GetMessageCallback());

    std::signal(SIGINT, [](int){ g_loop->quit(); });
    server.Start();

    std::cout << "\n============================================\n"
              << "  Gateway 已启动 (微服务模式)\n"
              << "  端口: " << kDefaultPort << "\n"
              << "  ZK: 127.0.0.1:2181\n"
              << "============================================\n\n";

    loop.loop();
    return 0;
}
