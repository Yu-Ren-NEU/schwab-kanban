const chineseLabels = {
  "Trade Review / Investment Review": "Trade Review / 投资复盘",
  "SCHWAB · Offline transaction data": "SCHWAB · 离线交易数据",
  "USD · Local data · read-only": "USD · 本地离线数据 · 不会下单",
  "Account performance": "账户表现",
  "Loading local JSON…": "正在读取本地 JSON…",
  "Annualized returns use realized gains and net cash income": "年化按已实现收益和净现金收入计算",
  "Capital": "本金",
  "Weighted capital comparison": "时间加权本金对比",
  "Return components": "收益构成",
  "Trading gains and cash income": "交易收益与现金收入",
  "Return breakdown": "收益明细",
  "Realized returns": "已变现收益明细",
  "Realized trading gains, paid distributions, and adjustments by ticker. Cash interest appears in the account breakdown.": "按标的汇总已实现交易收益、已到账派息及相关调整。现金利息见账户收益构成。",
  "Dividend history": "历史派息明细",
  "Open-position returns": "当前持仓收益",
  "Market value less broker-reported cost basis, excluding cash. Percentage returns use that cost basis.": "持仓快照市值减券商成本，现金不参与。收益率以券商成本为分母。",
  "Ticker": "代码",
  "Shares": "股数",
  "Market value": "市值",
  "Cost": "成本",
  "Unrealized P&L": "浮盈亏",
  "Unrealized return": "浮盈亏率",
  "Portfolio analysis": "当前持仓分析",
  "Valuation scenarios": "估值回归空间",
  "Allocation": "持仓合理性",
  "Scoring rules": "配置评分规则",
  "The score uses direct positions in this account. It excludes ETF look-through and assets held elsewhere.": "评分仅使用 Schwab 账户的直接仓位，未穿透 ETF 或计入账户外资产。",
  "Allocation breakdown": "持仓分布",
  "By portfolio role": "按投资角色",
  "By ticker": "按标的",
  "Trade review board": "交易复盘看板",
  "▥　Trade Review Kanban": "▥　交易复盘 Kanban",
  "Cards group positions by holding status and cumulative contribution. Select a card for trades, cost, and holding days.": "按当前持仓状态和累计贡献自动分组；点击卡片查看每笔买卖、成本和持有天数。",
  "Search tickers": "搜索股票代码",
  "Sort by contribution": "按累计贡献排序",
  "Sort by market value": "按当前市值排序",
  "Sort by sales count": "按卖出次数排序",
  "Show SGOV separately": "单独展示 SGOV",
  "Individual trades and returns": "逐笔买入、卖出及对应收益率",
  "FIFO holding period and cost per sale": "每笔卖出的 FIFO 持仓时间与成本",
  "Realized and unrealized returns": "已实现收益和未实现收益拆分",
  "Separate SGOV reserve analysis": "SGOV 闲置资金单独分析",
  "Trading review and contribution rankings": "交易行为复盘与收益贡献排名",
  "Search, filter, and export transaction history": "完整交易历史搜索、筛选及 CSV 导出",
  "Trading review": "行为复盘",
  "Transaction history": "历史流水",
  "Search ticker or description": "搜索代码 / 描述",
  "All types": "全部类型",
  "Buy": "买入",
  "Sell": "卖出",
  "Transfers in/out": "资金转入/出",
  "Dividends / interest": "股息 / 利息",
  "Adjustment": "调整",
  "Export filtered CSV": "导出当前筛选 CSV",
  "Trade date": "交易日",
  "Settlement date": "结算日",
  "Type": "类型",
  "Quantity": "数量",
  "Price": "价格",
  "Cash change": "现金变化",
  "Fees": "费用",
  "Methodology": "数据口径",
  "Source: local Schwab JSON.": "来源：本地 Schwab JSON。",
  "The first deposit is used as the start date.": "账户开立日期未单独返回，以最早入金为起点。",
  "Cumulative contribution equals net sale proceeds less purchases, plus current value and cash income, less adjustments. Estimated realized trading gains use the remaining broker cost basis where reconciled. Individual sales use FIFO, with same-day purchases first when execution times are unavailable. FIFO may differ from broker tax lots. Net trade amounts already include fees.": "累计贡献 = 卖出净额 − 买入总额 + 当前市值 + 股息/利息 − 调整；已实现汇总 = 卖出净额 − 买入总额 + 券商剩余持仓成本。逐笔卖出按 FIFO 匹配买入，日期内无精确成交时间时买入优先；不代表税务批次，可能与券商成本存在差异。金额已含买卖现金流水中的费用，不重复扣费。",
  "SGOV counts toward the return including reserves. Realized annualized returns use Modified Dietz weighted capital. The numerator includes realized trades, dividends, and interest, less adjustments. The full account uses external transfers as flows. The invested sleeve treats non-SGOV trades, distributions, and adjustments as its flows. Ending values come from the positions snapshot.": "SGOV 作为储备单列，但仍计入含闲置资金账户年化；已变现收益年化沿用修正迪茨的时间加权本金。期间收益率使用「已实现交易收益＋派息及利息－相关调整」除以加权本金，再按复利年化。含闲置口径仅将外部入金/出金视为资金流；剔除闲置口径将非 SGOV 股票及 ETF 的买入、卖出、分红与调整视为独立投资组合的资金流，不含 SGOV 和现金，属于收益率估算而非精确时间加权收益率。期末市值采用 JSON 中的持仓快照。仅凭成交历史无法验证当时是否真的错杀或追高；卡片只提供结果及可核查的行为线索。",
  "Close": "关闭",
  "JavaScript is disabled. Open this dashboard through the local HTTP server.": "当前预览禁用了 JavaScript。请通过本地 HTTP 服务打开此页面。"
};
const languageKey = 'schwab-kanban-language';
let selectedLanguage = document.documentElement.lang;
try {
  const saved = localStorage.getItem(languageKey);
  if (saved === 'en' || saved === 'zh-CN') selectedLanguage = saved;
} catch {
  // The page still works when browser storage is blocked.
}
const requestedLanguage = new URLSearchParams(location.search).get('lang');
if (requestedLanguage === 'en' || requestedLanguage === 'zh-CN') selectedLanguage = requestedLanguage;
const translate = (english, chinese) => selectedLanguage === 'zh-CN' ? chinese : english;
const textLabels = [];
const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
while (walker.nextNode()) {
  const node = walker.currentNode;
  const english = node.textContent.trim();
  if (Object.hasOwn(chineseLabels, english)) {
    textLabels.push({node, english: node.textContent, chinese: node.textContent.replace(english, chineseLabels[english])});
  }
}
const placeholders = [...document.querySelectorAll('[placeholder]')].map(input => ({
  input, english: input.placeholder, chinese: chineseLabels[input.placeholder] ?? input.placeholder
}));

const languageToggle = document.getElementById('uiLanguage');
function renderLanguage() {
  document.documentElement.lang = selectedLanguage;
  for (const label of textLabels) label.node.textContent = translate(label.english, label.chinese);
  for (const label of placeholders) label.input.placeholder = translate(label.english, label.chinese);
  const switchLabel = translate(
    'Current language: English. Switch to Simplified Chinese.',
    '当前语言为简体中文。切换到英文。'
  );
  languageToggle.textContent = translate('EN', 'CN');
  languageToggle.setAttribute('aria-label', switchLabel);
  languageToggle.title = switchLabel;
}

renderLanguage();
languageToggle.addEventListener('click', () => {
  selectedLanguage = translate('zh-CN', 'en');
  try {
    localStorage.setItem(languageKey, selectedLanguage);
  } catch {
    // The URL also records the current language.
  }
  const url = new URL(location.href);
  url.searchParams.set('lang', selectedLanguage);
  history.replaceState(history.state, '', url);
  renderLanguage();
  document.dispatchEvent(new Event('dashboard-language-change'));
});
