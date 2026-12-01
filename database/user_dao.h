#ifndef FILESERVER_DATABASE_USER_DAO_H_
#define FILESERVER_DATABASE_USER_DAO_H_

#include <string>
#include <memory>

#include "database/user.h"
#include "database/mysql_pool.h"
#include "common/common.h"

namespace fileserver {
namespace database {

// ── 用户数据访问对象 ─────────────────────────────────────────────
//
// 封装所有 user 表的 SQL 操作。
// Service 层不直接写 SQL，通过 DAO 访问数据库。
//
// 使用 MySQL C API 的 prepared statement 防止 SQL 注入。
class UserDAO {
public:
    explicit UserDAO(MysqlPool* pool);
    ~UserDAO() = default;

    FILESERVER_DISALLOW_COPY_AND_MOVE(UserDAO);

    // ── CRUD 操作 ────────────────────────────────────────────────

    // 插入新用户，返回自增 ID，失败返回 -1，重复返回 -2
    int64_t Insert(const User& user);

    UserPtr FindByUsername(const std::string& username);
    UserPtr FindByPhone(const std::string& phone);
    UserPtr FindByEmail(const std::string& email);
    UserPtr FindById(int64_t id);
    UserPtr FindByToken(const std::string& token);

    bool UpdateToken(int64_t user_id, const std::string& token);
    bool UpdatePhone(int64_t user_id, const std::string& phone);
    bool UpdateEmail(int64_t user_id, const std::string& email);
    bool UpdateUsername(int64_t user_id, const std::string& username);

private:
    MysqlPool* pool_;  // 不持有所有权
};

}  // namespace database
}  // namespace fileserver

#endif  // FILESERVER_DATABASE_USER_DAO_H_
