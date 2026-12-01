#ifndef FILESERVER_DATABASE_FILE_DAO_H_
#define FILESERVER_DATABASE_FILE_DAO_H_

#include <vector>
#include <string>
#include <memory>

#include "database/file_info.h"
#include "database/mysql_pool.h"
#include "common/common.h"

namespace fileserver {
namespace database {

// ── 文件元数据 DAO ───────────────────────────────────────────────
//
// 封装 file_info 表的所有 SQL 操作。
// 全部使用 Prepared Statement 防 SQL 注入。
class FileDAO {
public:
    explicit FileDAO(MysqlPool* pool);

    FILESERVER_DISALLOW_COPY_AND_MOVE(FileDAO);

    // ── CRUD ─────────────────────────────────────────────────────

    // 插入文件记录 (upload_start)
    int64_t Insert(const FileInfo& file);

    // 按 ID 查询
    FileInfoPtr FindById(int64_t file_id);

    // 查询用户的所有文件 (不含已删除)
    std::vector<FileInfoPtr> FindByUserId(int64_t user_id);

    // 查询用户已删除的文件 (回收站, status = 2)
    std::vector<FileInfoPtr> FindDeletedByUserId(int64_t user_id);

    // 更新上传进度
    bool UpdateUploadSize(int64_t file_id, int64_t upload_size);

    bool ConfirmUploadChunk(int64_t file_id, int64_t user_id, int64_t offset, int64_t size);

    // 更新文件状态
    bool UpdateStatus(int64_t file_id, int32_t status);

    // 软删除 (status = 2)
    bool SoftDelete(int64_t file_id);

    // 硬删除（物理删除数据库记录，仅用于回收站永久删除）
    bool HardDelete(int64_t file_id);

    // ── 断点续传 ─────────────────────────────────────────────────
    // 秒传：查找同用户下已完成且 MD5 + 大小一致的文件
    FileInfoPtr FindCompletedByHash(int64_t user_id, int64_t filesize,
                                    const std::string& md5);

    // 统计引用同一磁盘文件的记录数（秒传后多条记录共享一个 filepath）
    int64_t CountByFilepath(const std::string& filepath);

    // 查找用户某个未完成的上传（用于续传）
    // 匹配条件: user_id + filename + filesize + md5 完全相同 + status=0
    FileInfoPtr FindIncompleteByKey(int64_t user_id,
                                     const std::string& filename,
                                     int64_t filesize,
                                     const std::string& md5);

private:
    MysqlPool* pool_;
};

}  // namespace database
}  // namespace fileserver

#endif  // FILESERVER_DATABASE_FILE_DAO_H_
