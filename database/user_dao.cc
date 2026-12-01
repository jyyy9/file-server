#include "database/user_dao.h"
#include "common/logger.h"

#include <mysql/mysql.h>
#include <cstring>

namespace fileserver {
namespace database {

namespace {

// 统一的结果列顺序（与所有 SELECT 保持一致）：
//   id, username, password, token, phone, email, create_time
constexpr int kCols = 7;

// 绑定结果并取一行构造 User；调用方负责 free/close
UserPtr FetchUser(MYSQL_STMT* stmt) {
    int64_t id = 0;
    char name_buf[65] = {0};
    char pass_buf[129] = {0};
    char token_buf[129] = {0};
    char phone_buf[21] = {0};
    char email_buf[129] = {0};
    char time_buf[32] = {0};
    unsigned long name_len = 0, pass_len = 0, token_len = 0;
    unsigned long phone_len = 0, email_len = 0, time_len = 0;
    bool name_null = false, pass_null = false, token_null = false;
    bool phone_null = false, email_null = false, time_null = false;

    MYSQL_BIND result[kCols];
    std::memset(result, 0, sizeof(result));

    result[0].buffer_type = MYSQL_TYPE_LONGLONG;
    result[0].buffer      = &id;

    auto bind_str = [](MYSQL_BIND& b, char* buf, size_t cap,
                       unsigned long* len, bool* is_null) {
        b.buffer_type   = MYSQL_TYPE_STRING;
        b.buffer        = buf;
        b.buffer_length = static_cast<unsigned long>(cap - 1);
        b.length        = len;
        b.is_null       = is_null;
    };
    bind_str(result[1], name_buf,  sizeof(name_buf),  &name_len,  &name_null);
    bind_str(result[2], pass_buf,  sizeof(pass_buf),  &pass_len,  &pass_null);
    bind_str(result[3], token_buf, sizeof(token_buf), &token_len, &token_null);
    bind_str(result[4], phone_buf, sizeof(phone_buf), &phone_len, &phone_null);
    bind_str(result[5], email_buf, sizeof(email_buf), &email_len, &email_null);
    bind_str(result[6], time_buf,  sizeof(time_buf),  &time_len,  &time_null);

    mysql_stmt_bind_result(stmt, result);
    mysql_stmt_store_result(stmt);

    UserPtr user;
    if (mysql_stmt_fetch(stmt) == 0) {
        if (!name_null)  name_buf[name_len < 64 ? name_len : 64] = '\0';
        if (!pass_null)  pass_buf[pass_len < 128 ? pass_len : 128] = '\0';
        if (!token_null) token_buf[token_len < 128 ? token_len : 128] = '\0';
        if (!phone_null) phone_buf[phone_len < 20 ? phone_len : 20] = '\0';
        if (!email_null) email_buf[email_len < 128 ? email_len : 128] = '\0';
        if (!time_null)  time_buf[time_len < 31 ? time_len : 31] = '\0';

        user = std::make_shared<User>();
        user->id          = id;
        user->username    = name_null  ? "" : name_buf;
        user->password    = pass_null  ? "" : pass_buf;
        user->token       = token_null ? "" : token_buf;
        user->phone       = phone_null ? "" : phone_buf;
        user->email       = email_null ? "" : email_buf;
        user->create_time = time_null  ? "" : time_buf;
    }

    mysql_stmt_free_result(stmt);
    return user;
}

// 通用的"按单个字符串参数查询用户"
UserPtr FindByStringColumn(MysqlPool* pool,
                           const std::string& sql,
                           const std::string& value) {
    auto conn = pool->GetConnection();
    if (!conn) return nullptr;

    MYSQL_STMT* stmt = mysql_stmt_init(conn.get());
    if (!stmt) return nullptr;
    if (mysql_stmt_prepare(stmt, sql.c_str(), sql.size()) != 0) {
        mysql_stmt_close(stmt);
        return nullptr;
    }

    unsigned long len = value.size();
    MYSQL_BIND bind[1];
    std::memset(bind, 0, sizeof(bind));
    bind[0].buffer_type   = MYSQL_TYPE_STRING;
    bind[0].buffer        = const_cast<char*>(value.c_str());
    bind[0].buffer_length = len;
    bind[0].length        = &len;

    if (mysql_stmt_bind_param(stmt, bind) != 0 ||
        mysql_stmt_execute(stmt) != 0) {
        mysql_stmt_close(stmt);
        return nullptr;
    }

    UserPtr user = FetchUser(stmt);
    mysql_stmt_close(stmt);
    return user;
}

// 通用的"按 id 更新单个字符串字段"
bool UpdateStringField(MysqlPool* pool, const char* sql,
                       const std::string& value, int64_t user_id,
                       bool null_if_empty) {
    auto conn = pool->GetConnection();
    if (!conn) return false;

    MYSQL_STMT* stmt = mysql_stmt_init(conn.get());
    if (!stmt) return false;
    if (mysql_stmt_prepare(stmt, sql, std::strlen(sql)) != 0) {
        mysql_stmt_close(stmt);
        return false;
    }

    bool is_null = null_if_empty && value.empty();
    unsigned long len = value.size();
    MYSQL_BIND bind[2];
    std::memset(bind, 0, sizeof(bind));
    bind[0].buffer_type   = MYSQL_TYPE_STRING;
    bind[0].buffer        = const_cast<char*>(value.c_str());
    bind[0].buffer_length = len;
    bind[0].length        = &len;
    bind[0].is_null       = &is_null;
    bind[1].buffer_type   = MYSQL_TYPE_LONGLONG;
    bind[1].buffer        = &user_id;

    bool ok = (mysql_stmt_bind_param(stmt, bind) == 0 &&
               mysql_stmt_execute(stmt) == 0);
    mysql_stmt_close(stmt);
    return ok;
}

const char* kSelectColumns =
    "SELECT id, username, password, token, phone, email, create_time FROM user ";

}  // namespace

UserDAO::UserDAO(MysqlPool* pool)
    : pool_(pool)
{
    LOG_INFO("UserDAO 初始化完成");
}

// ── 插入用户 ─────────────────────────────────────────────────────
int64_t UserDAO::Insert(const User& user) {
    auto conn = pool_->GetConnection();
    if (!conn) {
        LOG_ERROR("UserDAO::Insert - 无法获取数据库连接");
        return -1;
    }

    const char* sql =
        "INSERT INTO user (username, password, token, phone, email, create_time) "
        "VALUES (?, ?, ?, ?, ?, NOW())";

    MYSQL_STMT* stmt = mysql_stmt_init(conn.get());
    if (!stmt) {
        LOG_ERROR("mysql_stmt_init 失败");
        return -1;
    }
    if (mysql_stmt_prepare(stmt, sql, std::strlen(sql)) != 0) {
        LOG_ERROR(std::string("mysql_stmt_prepare 失败: ") + mysql_stmt_error(stmt));
        mysql_stmt_close(stmt);
        return -1;
    }

    bool phone_is_null = user.phone.empty();
    bool email_is_null = user.email.empty();

    unsigned long username_len = user.username.size();
    unsigned long password_len = user.password.size();
    unsigned long token_len    = user.token.size();
    unsigned long phone_len    = user.phone.size();
    unsigned long email_len    = user.email.size();

    MYSQL_BIND bind[5];
    std::memset(bind, 0, sizeof(bind));

    bind[0].buffer_type = MYSQL_TYPE_STRING;
    bind[0].buffer = const_cast<char*>(user.username.c_str());
    bind[0].buffer_length = username_len;
    bind[0].length = &username_len;

    bind[1].buffer_type = MYSQL_TYPE_STRING;
    bind[1].buffer = const_cast<char*>(user.password.c_str());
    bind[1].buffer_length = password_len;
    bind[1].length = &password_len;

    bind[2].buffer_type = MYSQL_TYPE_STRING;
    bind[2].buffer = const_cast<char*>(user.token.c_str());
    bind[2].buffer_length = token_len;
    bind[2].length = &token_len;

    bind[3].buffer_type = MYSQL_TYPE_STRING;
    bind[3].buffer = const_cast<char*>(user.phone.c_str());
    bind[3].buffer_length = phone_len;
    bind[3].length = &phone_len;
    bind[3].is_null = &phone_is_null;

    bind[4].buffer_type = MYSQL_TYPE_STRING;
    bind[4].buffer = const_cast<char*>(user.email.c_str());
    bind[4].buffer_length = email_len;
    bind[4].length = &email_len;
    bind[4].is_null = &email_is_null;

    if (mysql_stmt_bind_param(stmt, bind) != 0 ||
        mysql_stmt_execute(stmt) != 0) {
        std::string err = mysql_stmt_error(stmt);
        mysql_stmt_close(stmt);
        if (err.find("Duplicate") != std::string::npos) {
            LOG_WARNING("用户名/手机号/邮箱已存在: " + user.username);
            return -2;
        }
        LOG_ERROR("UserDAO::Insert 失败: " + err);
        return -1;
    }

    int64_t id = mysql_stmt_insert_id(stmt);
    mysql_stmt_close(stmt);
    LOG_INFO("用户注册成功: id=" + std::to_string(id) + ", username=" + user.username);
    return id;
}

// ── 查询 ─────────────────────────────────────────────────────────
UserPtr UserDAO::FindByUsername(const std::string& username) {
    return FindByStringColumn(pool_,
        std::string(kSelectColumns) + "WHERE username = ?", username);
}

UserPtr UserDAO::FindByPhone(const std::string& phone) {
    return FindByStringColumn(pool_,
        std::string(kSelectColumns) + "WHERE phone = ?", phone);
}

UserPtr UserDAO::FindByEmail(const std::string& email) {
    return FindByStringColumn(pool_,
        std::string(kSelectColumns) + "WHERE email = ?", email);
}

UserPtr UserDAO::FindById(int64_t id) {
    auto conn = pool_->GetConnection();
    if (!conn) return nullptr;

    std::string sql = std::string(kSelectColumns) + "WHERE id = ?";
    MYSQL_STMT* stmt = mysql_stmt_init(conn.get());
    if (!stmt) return nullptr;
    if (mysql_stmt_prepare(stmt, sql.c_str(), sql.size()) != 0) {
        mysql_stmt_close(stmt);
        return nullptr;
    }

    MYSQL_BIND bind[1];
    std::memset(bind, 0, sizeof(bind));
    bind[0].buffer_type = MYSQL_TYPE_LONGLONG;
    bind[0].buffer      = &id;

    if (mysql_stmt_bind_param(stmt, bind) != 0 ||
        mysql_stmt_execute(stmt) != 0) {
        mysql_stmt_close(stmt);
        return nullptr;
    }

    UserPtr user = FetchUser(stmt);
    mysql_stmt_close(stmt);
    return user;
}

UserPtr UserDAO::FindByToken(const std::string& token) {
    return FindByStringColumn(pool_,
        std::string(kSelectColumns) + "WHERE token = ? AND token != ''", token);
}

// ── 更新 ─────────────────────────────────────────────────────────
bool UserDAO::UpdateToken(int64_t user_id, const std::string& token) {
    return UpdateStringField(pool_, "UPDATE user SET token = ? WHERE id = ?",
                             token, user_id, false);
}

bool UserDAO::UpdatePhone(int64_t user_id, const std::string& phone) {
    return UpdateStringField(pool_, "UPDATE user SET phone = ? WHERE id = ?",
                             phone, user_id, true);
}

bool UserDAO::UpdateEmail(int64_t user_id, const std::string& email) {
    return UpdateStringField(pool_, "UPDATE user SET email = ? WHERE id = ?",
                             email, user_id, true);
}

bool UserDAO::UpdateUsername(int64_t user_id, const std::string& username) {
    return UpdateStringField(pool_, "UPDATE user SET username = ? WHERE id = ?",
                             username, user_id, false);
}

}  // namespace database
}  // namespace fileserver
