/**
 * 数据格式化工具
 */

/**
 * 格式化日期
 * @param {number|string|Date} date - 时间戳或日期字符串
 * @param {string} format - 格式模板：'date' | 'datetime' | 'relative' | 'smart'
 */
export function formatDate(date, format = 'smart') {
  if (!date) return '';
  const d = new Date(date);
  const now = new Date();

  if (format === 'date') {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  if (format === 'datetime') {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  if (format === 'relative') {
    const diff = now.getTime() - d.getTime();
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (seconds < 60) return '刚刚';
    if (minutes < 60) return `${minutes} 分钟前`;
    if (hours < 24) return `${hours} 小时前`;
    if (days < 7) return `${days} 天前`;
    if (days < 30) return `${Math.floor(days / 7)} 周前`;
    return formatDate(date, 'date');
  }

  // smart: 今天显示时间，昨天显示"昨天"，更早显示日期
  const isToday = d.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const isYesterday = d.toDateString() === yesterday.toDateString();

  if (isToday) return `今天 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (isYesterday) return `昨天 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * 格式化用时（秒 → 友好显示）
 */
export function formatDuration(seconds) {
  if (!seconds || seconds <= 0) return '—';
  if (seconds < 60) return `${seconds}秒`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return secs > 0 ? `${mins}分${secs}秒` : `${mins}分钟`;
}

/**
 * 格式化正确率为百分比
 */
export function formatPercent(value) {
  if (value === null || value === undefined) return '—';
  return `${Math.round(value)}%`;
}

/**
 * 格式化数字（大数字加千分位）
 */
export function formatNumber(num) {
  if (num === null || num === undefined) return '0';
  return num.toLocaleString('zh-CN');
}

function pad(n) {
  return String(n).padStart(2, '0');
}

/**
 * 天数格式化（复习间隔）
 */
export function formatInterval(days) {
  if (days <= 0) return '今天';
  if (days === 1) return '明天';
  if (days < 30) return `${days} 天后`;
  if (days < 365) return `${Math.floor(days / 30)} 个月后`;
  return `${Math.floor(days / 365)} 年后`;
}

/**
 * 截断字符串
 */
export function truncate(str, maxLength = 50) {
  if (!str) return '';
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength) + '...';
}
