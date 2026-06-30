/**
 * 数据备份与恢复服务
 */
import db from '../db/index.js';

/**
 * 导出全量数据为 JSON 文件并下载
 */
export async function exportToJSON() {
  const exportData = await db.exportAll();
  const blob = new Blob(
    [JSON.stringify(exportData, null, 2)],
    { type: 'application/json' }
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const timestamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `公考复盘数据_${timestamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
}

/**
 * 从 JSON 文件导入数据
 * @param {File} file
 */
export async function importFromJSON(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if (!data.data || !data.version) {
          reject(new Error('无效的备份文件格式'));
          return;
        }
        await db.importAll(data);
        resolve({ success: true, version: data.version, exportedAt: data.exportedAt });
      } catch (err) {
        reject(new Error(`导入失败: ${err.message}`));
      }
    };
    reader.onerror = () => reject(new Error('文件读取失败'));
    reader.readAsText(file);
  });
}

/**
 * 请求持久化存储
 */
export async function requestPersistentStorage() {
  if (!navigator.storage?.persist) return false;
  try {
    const isPersisted = await navigator.storage.persisted();
    if (isPersisted) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

/**
 * 检查存储状态
 */
export async function getStorageInfo() {
  const info = { isPersisted: false, usage: 0, quota: 0, percentage: 0 };

  if (navigator.storage?.persisted) {
    info.isPersisted = await navigator.storage.persisted();
  }

  if (navigator.storage?.estimate) {
    const est = await navigator.storage.estimate();
    info.usage = est.usage || 0;
    info.quota = est.quota || 0;
    info.percentage = info.quota > 0 ? Math.round((info.usage / info.quota) * 100) : 0;
  }

  return info;
}

/**
 * 清除所有数据（带二次确认）
 */
export async function clearAllData(password) {
  // 简单确认：密码匹配"确认清除"意图
  if (password !== 'confirm-clear') {
    throw new Error('清除操作未确认');
  }

  const tables = [
    'subjects', 'knowledgePoints', 'questions', 'records',
    'reviews', 'dailyStats', 'chatSessions', 'chatMessages',
    'mockExams', 'mockExamQuestions', 'settings'
  ];

  for (const table of tables) {
    await db.table(table).clear();
  }

  // 重新初始化默认数据
  await db.initializeDefaults();
  return true;
}
