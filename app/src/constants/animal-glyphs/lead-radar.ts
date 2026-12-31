/**
 * 获客雷达专属动森风格矢量图标库
 *
 * @description
 * 遵循《动森矢量图标规范》(docs/standards/animal-vector-icon-specification.md)：
 * - 24×24 画布 (viewBox="0 0 24 24")，核心几何约束在 [3, 3, 21, 21] 安全区内
 * - 统一 1.3px 圆角描边 class="s" / "sf"，描边色由 --am-stroke (#543d2b) 注入
 * - 动森标准色板 (--am-wood / --am-teal / --am-yellow / --am-leaf / --am-red / --am-blue / --am-orange)
 * - 纯 CSS 动效子部件 (.am-bob, .am-glow, .am-spark, .am-swing, .am-sheen, .am-wiggle, .am-spin, .am-lite1/2)
 */

export const LEAD_RADAR_GLYPHS: Record<string, string> = {
  // 1 获客雷达主图标：原木雷达天线盘 + 脉冲波纹 + 信号红珠 + 闪星
  "radar-dish":
    '<g class="am-bob">' +
    '<path class="sf" d="M6.2 19.6 H17.8 L15.8 16.4 H8.2 Z" fill="var(--am-wood)"/>' +
    '<path class="s" d="M12 16.4 V13.2"/>' +
    '<path class="sf" d="M5.6 11.4 A6.8 6.8 0 0 0 15.2 11.4 L10.4 6.6 Z" fill="#fffaf0"/>' +
    '<path class="sf" d="M7.2 10.6 A4.6 4.6 0 0 0 13.6 10.6 L10.4 7.4 Z" fill="var(--am-teal)"/>' +
    '<line class="s" x1="11.2" y1="8.8" x2="14.6" y2="5.4"/>' +
    '<circle class="am-glow sf" cx="15.2" cy="4.8" r="1.5" fill="var(--am-red)"/>' +
    "</g>" +
    '<path class="am-lite1 s" d="M16.4 8.2 A4.2 4.2 0 0 1 18.8 11.6" style="stroke:var(--am-teal)"/>' +
    '<path class="am-lite2 s" d="M18.2 6.4 A6.6 6.6 0 0 1 20.6 11.8" style="stroke:var(--am-leaf)"/>' +
    '<path class="am-spark" d="M5 5 l.45 1.1 1.1.45-1.1.45-.45 1.1-.45-1.1-1.1-.45 1.1-.45z" fill="var(--am-yellow)"/>',

  // 2 正式客户总池 KPI：经典动森铃钱客户袋 + 红丝带 + 星星徽记
  "radar-bell-bag":
    '<g class="am-bob">' +
    '<path class="am-swing sf" d="M9.4 6.8 C9.4 5.2 14.6 5.2 14.6 6.8 C16.2 6.8 16.2 8.4 14.6 8.4 H9.4 C7.8 8.4 7.8 6.8 9.4 6.8 Z" fill="var(--am-red)" style="transform-origin:12px 7px"/>' +
    '<path class="sf" d="M8.2 8 H15.8 C18.1 8 20 10.6 20 14.4 C20 18.6 16.6 20.6 12 20.6 C7.4 20.6 4 18.6 4 14.4 C4 10.6 5.9 8 8.2 8 Z" fill="var(--am-yellow)"/>' +
    '<circle class="sf" cx="12" cy="14.2" r="3.1" fill="#ffe08a"/>' +
    '<path class="am-spark" d="M12 12.1 l.55 1.3 1.4.2-1 1 .25 1.4-1.2-.7-1.2.7.25-1.4-1-1 1.4-.2z" fill="var(--am-orange)"/>' +
    "</g>" +
    '<path class="am-spark2" d="M18.8 4.4 l.4 1.05 1.05.4-1.05.4-.4 1.05-.4-1.05-1.05-.4 1.05-.4z" fill="var(--am-yellow)"/>',

  // 3 A 级精准核实 KPI：动森绿叶勋章 + 飘带 + 亮金星芒
  "radar-leaf-badge":
    '<path class="am-flag sf" d="M9.2 13.5 L8.6 20.5 L12 18.6 L15.4 20.5 L14.8 13.5 Z" fill="var(--am-orange)" style="transform-origin:top center"/>' +
    '<g class="am-bob">' +
    '<circle class="sf" cx="12" cy="10" r="6" fill="var(--am-leaf)"/>' +
    '<circle class="sf" cx="12" cy="10" r="4" fill="#fffaf0"/>' +
    '<path class="s" d="M9.8 10.1 L11.4 11.7 L14.6 8.4" style="stroke:var(--am-green)"/>' +
    "</g>" +
    '<path class="am-spark" d="M19 4.5 l.45 1.15 1.15.45-1.15.45-.45 1.15-.45-1.15-1.15-.45 1.15-.45z" fill="var(--am-yellow)"/>',

  // 4 B 级待确认主体 KPI：手账木牌 + 放大镜探查
  "radar-loupe-card":
    '<g class="am-bob">' +
    '<rect class="sf" x="4" y="4" width="11.6" height="14.8" rx="2" fill="#fffaf0"/>' +
    '<rect class="sf" x="6" y="6.2" width="7.6" height="2.4" rx=".8" fill="var(--am-yellow)"/>' +
    '<line class="am-lite1 s" x1="6.4" y1="11.4" x2="12.2" y2="11.4"/>' +
    '<line class="am-lite2 s" x1="6.4" y1="14.4" x2="10.4" y2="14.4"/>' +
    "</g>" +
    '<g class="am-wiggle">' +
    '<circle class="sf" cx="15.2" cy="13.6" r="3.9" fill="#dff1f8"/>' +
    '<circle class="am-glow" cx="14.2" cy="12.5" r="1.2" fill="#fffaf0"/>' +
    '<line class="s" x1="18.1" y1="16.5" x2="20.6" y2="19"/>' +
    "</g>",

  // 5 C 级拓展 / 旧库 KPI：动森暖蓝纸飞机 + 尾迹闪星
  "radar-paper-plane":
    '<g class="am-bob">' +
    '<path class="sf" d="M3.8 11.4 L20.2 4.6 L16.2 19.2 L11.4 14.8 Z" fill="var(--am-blue)"/>' +
    '<path class="sf" d="M20.2 4.6 L11.4 14.8 L11.2 19.2 L14.1 16.9" fill="#dff1f8"/>' +
    "</g>" +
    '<path class="am-lite1 s" d="M4.2 16.8 Q6.4 16.2 8.2 17.6" style="stroke:var(--am-teal)"/>' +
    '<path class="am-spark" d="M6.4 5.2 l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4z" fill="var(--am-yellow)"/>',

  // 6 可外呼电话 KPI & 电话口袋：薄荷青 NookPhone + 屏幕扫光 + 铃声提示点
  "radar-phone":
    '<g class="am-bob">' +
    '<rect class="sf" x="5.4" y="3.2" width="13.2" height="17.8" rx="3" fill="var(--am-teal)"/>' +
    '<rect class="sf" x="7.2" y="5.4" width="9.6" height="11" rx="1.3" fill="#fffaf0"/>' +
    '<rect class="am-sheen sf" x="8.2" y="7" width="7.6" height="4.4" rx="1" fill="#dff1f8"/>' +
    '<path class="s" d="M9.6 13.8 H14.4" style="stroke:var(--am-teal)"/>' +
    '<circle cx="12" cy="18.6" r="1" fill="#fffaf0"/>' +
    "</g>" +
    '<circle class="am-glow sf" cx="18.2" cy="5.6" r="2.1" fill="var(--am-yellow)"/>' +
    '<path class="am-spark" d="M4.2 6.2 l.35 .95 .95.35-.95.35-.35.95-.35-.95-.95-.35.95-.35z" fill="var(--am-orange)"/>',

  // 7 钻石 / 金牌会员 KPI：铃钱金皇冠 + 冰蓝钻石镶嵌
  "radar-crown":
    '<g class="am-bob">' +
    '<path class="sf" d="M4.2 16.2 L5.8 8.2 L9.6 11.4 L12 6.4 L14.4 11.4 L18.2 8.2 L19.8 16.2 Z" fill="var(--am-yellow)"/>' +
    '<rect class="sf" x="4.6" y="16.2" width="14.8" height="3.2" rx="1.2" fill="var(--am-orange)"/>' +
    '<polygon class="am-glow sf" points="12,10.2 13.8,12.6 12,15 10.2,12.6" fill="#dff1f8"/>' +
    '<circle class="am-lite1" cx="7.8" cy="13.6" r=".95" fill="var(--am-red)"/>' +
    '<circle class="am-lite2" cx="16.2" cy="13.6" r=".95" fill="var(--am-blue)"/>' +
    "</g>" +
    '<path class="am-spark" d="M12 3 l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4z" fill="var(--am-yellow)"/>',

  // 8 V3.6 核实邮箱口袋：动森牛皮信封 + 红色火漆封口 + 星闪
  "radar-mail":
    '<g class="am-bob">' +
    '<rect class="sf" x="3.6" y="6.2" width="16.8" height="12.2" rx="2.2" fill="#fffaf0"/>' +
    '<path class="sf" d="M4.4 7 L12 13.2 L19.6 7" fill="var(--am-wood)"/>' +
    '<path class="s" d="M4.6 17.4 L9.4 12.8 M19.4 17.4 L14.6 12.8"/>' +
    '<circle class="am-glow sf" cx="12" cy="13" r="2.2" fill="var(--am-red)"/>' +
    "</g>" +
    '<path class="am-spark" d="M19.2 4.2 l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4z" fill="var(--am-yellow)"/>',

  // 9 集团防撞单提醒条：摇摆暖黄警示木盾
  "radar-shield-warn":
    '<g class="am-swing" style="transform-origin:12px 4px">' +
    '<path class="sf" d="M12 3.8 L19 6.6 V11.8 C19 16.2 15.9 19.2 12 20.6 C8.1 19.2 5 16.2 5 11.8 V6.6 Z" fill="var(--am-yellow)"/>' +
    '<path class="sf" d="M12 5.8 L17 7.8 V11.6 C17 14.9 14.8 17.2 12 18.4 C9.2 17.2 7 14.9 7 11.6 V7.8 Z" fill="#fffaf0"/>' +
    '<line class="s" x1="12" y1="8.8" x2="12" y2="12.6" style="stroke:var(--am-orange)"/>' +
    '<circle class="am-glow" cx="12" cy="15.1" r="1.05" fill="var(--am-red)"/>' +
    "</g>",

  // 10 导出清单 / 作战档案：手账卷轴 + 下载箭头
  "radar-export":
    '<g class="am-bob">' +
    '<rect class="sf" x="5" y="3.8" width="14" height="16.4" rx="2.4" fill="#fffaf0"/>' +
    '<rect class="sf" x="7.4" y="6.2" width="9.2" height="2.4" rx=".8" fill="var(--am-teal)"/>' +
    '<line class="am-lite1 s" x1="7.8" y1="11.2" x2="16.2" y2="11.2"/>' +
    '<path class="am-hop s" d="M12 13 V17.4 M9.8 15.4 L12 17.6 L14.2 15.4" style="stroke:var(--am-green)"/>' +
    "</g>" +
    '<path class="am-spark" d="M19.2 5.2 l.35 .95 .95.35-.95.35-.35.95-.35-.95-.95-.35.95-.35z" fill="var(--am-yellow)"/>',

  // 11 回到顶部：铃钱气球 + 向上箭头 + 摇曳绳尾 + 闪星
  "radar-back-top":
    '<path class="am-swing s" d="M12 15.6 C11.2 17.4 12.8 18.8 11.8 20.6" style="transform-origin:12px 15.6px"/>' +
    '<g class="am-bob">' +
    '<circle class="sf" cx="12" cy="9.4" r="5.6" fill="var(--am-yellow)"/>' +
    '<path class="sf" d="M10.7 15 L12 16.3 L13.3 15 Z" fill="var(--am-orange)"/>' +
    '<circle class="am-glow" cx="9.6" cy="7.2" r="1.2" fill="#fffaf0"/>' +
    '<path class="am-hop s" d="M12 12 V7.2 M9.8 9.2 L12 7 L14.2 9.2"/>' +
    "</g>" +
    '<path class="am-spark" d="M18.8 4.4 l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4z" fill="var(--am-orange)"/>',

  // 12 回到总览表：快速总览手账列表 + 绿叶向上返回徽章
  "radar-back-roster":
    '<g class="am-bob">' +
    '<rect class="sf" x="3.8" y="4.2" width="12.6" height="15.2" rx="2.2" fill="#fffaf0"/>' +
    '<rect class="sf" x="5.8" y="6.4" width="8.6" height="2.4" rx=".8" fill="var(--am-wood)"/>' +
    '<line class="am-lite1 s" x1="6.2" y1="11.4" x2="13.4" y2="11.4"/>' +
    '<line class="am-lite2 s" x1="6.2" y1="14.4" x2="11.6" y2="14.4"/>' +
    "</g>" +
    '<g class="am-hop">' +
    '<circle class="sf" cx="16.8" cy="15.6" r="3.8" fill="var(--am-leaf)"/>' +
    '<path class="s" d="M16.8 17.4 V13.8 M15.2 15.2 L16.8 13.6 L18.4 15.2" style="stroke:#fffaf0"/>' +
    "</g>" +
    '<path class="am-spark" d="M18.8 5.2 l.35 .95 .95.35-.95.35-.35.95-.35-.95-.95-.35.95-.35z" fill="var(--am-yellow)"/>',

  // 13 智能获客顶级目录：动森雷达天线台 + 绿叶基座 + 脉冲信号波
  "menu-lead-acquisition":
    '<g class="am-bob">' +
    '<path class="sf" d="M6.4 19.6 H17.6 L15.6 16.4 H8.4 Z" fill="var(--am-leaf)"/>' +
    '<path class="s" d="M12 16.4 V13.2"/>' +
    '<path class="sf" d="M5.6 11.4 A6.6 6.6 0 0 0 15 11.4 L10.3 6.7 Z" fill="#fffaf0"/>' +
    '<path class="sf" d="M7.3 10.6 A4.4 4.4 0 0 0 13.5 10.6 L10.4 7.5 Z" fill="var(--am-teal)"/>' +
    '<line class="s" x1="11.2" y1="8.8" x2="14.6" y2="5.4"/>' +
    '<circle class="am-glow sf" cx="15.2" cy="4.8" r="1.45" fill="var(--am-red)"/>' +
    "</g>" +
    '<path class="am-lite1 s" d="M16.5 8.4 A4.2 4.2 0 0 1 18.8 11.6" style="stroke:var(--am-teal)"/>' +
    '<path class="am-spark" d="M5 5.2 l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4z" fill="var(--am-yellow)"/>',

  // 14 获客概览：奶油看板 + 递进柱状图 + 绿叶角标
  "menu-lead-overview":
    '<g class="am-bob">' +
    '<rect class="sf" x="3.8" y="4.4" width="16.4" height="14.4" rx="2.4" fill="#fffaf0"/>' +
    '<rect class="sf" x="5.4" y="5.8" width="13.2" height="2.4" rx=".8" fill="var(--am-teal)"/>' +
    '<rect class="am-bar1 sf" x="6.4" y="13" width="2.4" height="4" rx=".6" fill="var(--am-leaf)" style="transform-origin:bottom center"/>' +
    '<rect class="am-bar2 sf" x="10.8" y="10.8" width="2.4" height="6.2" rx=".6" fill="var(--am-yellow)" style="transform-origin:bottom center"/>' +
    '<rect class="am-bar3 sf" x="15.2" y="9.4" width="2.4" height="7.6" rx=".6" fill="var(--am-orange)" style="transform-origin:bottom center"/>' +
    "</g>" +
    '<path class="am-spark" d="M19 3.6 l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4z" fill="var(--am-yellow)"/>',

  // 15 发起获客：暖蓝纸飞机 + 发射轨迹 + 闪星
  "menu-lead-create":
    '<g class="am-bob">' +
    '<path class="sf" d="M3.8 11.4 L20 4.6 L16.2 19.2 L11.4 14.8 Z" fill="var(--am-blue)"/>' +
    '<path class="sf" d="M20 4.6 L11.4 14.8 L11.2 19.2 L14.1 16.9" fill="#dff1f8"/>' +
    "</g>" +
    '<path class="am-lite1 s" d="M4.2 17 Q6.6 16.2 8.4 17.8" style="stroke:var(--am-teal)"/>' +
    '<path class="am-spark" d="M6.4 5 l.45 1.05 1.05.45-1.05.45-.45 1.05-.45-1.05-1.05-.45 1.05-.45z" fill="var(--am-yellow)"/>',

  // 16 任务中心：动森手账板 + 进度条 + 绿叶对勾徽章
  "menu-lead-tasks":
    '<g class="am-bob">' +
    '<rect class="sf" x="4.4" y="4.2" width="13.4" height="16" rx="2.2" fill="#fffaf0"/>' +
    '<rect class="sf" x="7.8" y="3.2" width="6.6" height="2.6" rx="1" fill="var(--am-wood)"/>' +
    '<line class="am-lite1 s" x1="7.2" y1="9.6" x2="14.8" y2="9.6"/>' +
    '<line class="am-lite2 s" x1="7.2" y1="12.8" x2="13.2" y2="12.8"/>' +
    '<line class="am-lite3 s" x1="7.2" y1="16" x2="11.6" y2="16"/>' +
    "</g>" +
    '<g class="am-glow">' +
    '<circle class="sf" cx="17.2" cy="16.4" r="3.4" fill="var(--am-leaf)"/>' +
    '<path class="s" d="M15.8 16.5 L16.8 17.6 L18.8 15.3" style="stroke:#fffaf0"/>' +
    "</g>",

  // 17 获客雷达：客户手账卡 + 探查放大镜
  "menu-lead-radar":
    '<g class="am-bob">' +
    '<rect class="sf" x="4" y="4.2" width="11.6" height="14.8" rx="2" fill="#fffaf0"/>' +
    '<rect class="sf" x="6" y="6.4" width="7.6" height="2.4" rx=".8" fill="var(--am-teal)"/>' +
    '<line class="am-lite1 s" x1="6.4" y1="11.6" x2="12.2" y2="11.6"/>' +
    '<line class="am-lite2 s" x1="6.4" y1="14.6" x2="10.6" y2="14.6"/>' +
    "</g>" +
    '<g class="am-wiggle">' +
    '<circle class="sf" cx="15.2" cy="13.8" r="3.8" fill="#dff1f8"/>' +
    '<circle class="am-glow" cx="14.3" cy="12.7" r="1.2" fill="#fffaf0"/>' +
    '<line class="s" x1="18.1" y1="16.7" x2="20.6" y2="19.2"/>' +
    "</g>",

  // 18 用量与成本：铃钱袋 + 星闪金币
  "menu-lead-usage":
    '<g class="am-bob">' +
    '<path class="am-swing sf" d="M9.4 6.8 C9.4 5.2 14.6 5.2 14.6 6.8 C16.2 6.8 16.2 8.4 14.6 8.4 H9.4 C7.8 8.4 7.8 6.8 9.4 6.8 Z" fill="var(--am-red)" style="transform-origin:12px 7px"/>' +
    '<path class="sf" d="M8.2 8 H15.8 C18.1 8 20 10.6 20 14.4 C20 18.6 16.6 20.6 12 20.6 C7.4 20.6 4 18.6 4 14.4 C4 10.6 5.9 8 8.2 8 Z" fill="var(--am-yellow)"/>' +
    '<circle class="sf" cx="12" cy="14.2" r="3.1" fill="#ffe08a"/>' +
    '<path class="am-spark" d="M12 12.1 l.55 1.3 1.4.2-1 1 .25 1.4-1.2-.7-1.2.7.25-1.4-1-1 1.4-.2z" fill="var(--am-orange)"/>' +
    "</g>",

  // 19 API 密钥管理：动森金钥匙 + 安全木盾
  "menu-lead-accounts":
    '<g class="am-bob">' +
    '<path class="sf" d="M12 3.8 L18.8 6.4 V11.4 C18.8 15.8 15.8 18.8 12 20.2 C8.2 18.8 5.2 15.8 5.2 11.4 V6.4 Z" fill="var(--am-wood)"/>' +
    '<path class="sf" d="M12 5.6 L16.8 7.6 V11.2 C16.8 14.4 14.7 16.6 12 17.8 C9.3 16.6 7.2 14.4 7.2 11.2 V7.6 Z" fill="#fffaf0"/>' +
    "</g>" +
    '<g class="am-glow">' +
    '<circle class="sf" cx="10.4" cy="11.6" r="2.2" fill="var(--am-yellow)"/>' +
    '<path class="s" d="M12.6 11.6 H16.2 M14.8 11.6 V13.4" style="stroke:var(--am-orange)"/>' +
    "</g>" +
    '<path class="am-spark" d="M18.8 4.2 l.35 .95 .95.35-.95.35-.35.95-.35-.95-.95-.35.95-.35z" fill="var(--am-yellow)"/>',

  // 20 获客设置：暖木齿轮 + 中心薄荷核
  "menu-lead-settings":
    '<g class="am-spin4">' +
    '<circle class="sf" cx="12" cy="12" r="5.6" fill="var(--am-wood)"/>' +
    '<path class="s" d="M12 4.2 V6.2 M12 17.8 V19.8 M4.2 12 H6.2 M17.8 12 H19.8 M6.5 6.5 L8 8 M16 16 L17.5 17.5 M17.5 6.5 L16 8 M8 16 L6.5 17.5"/>' +
    '<circle class="sf" cx="12" cy="12" r="2.6" fill="var(--am-teal)"/>' +
    "</g>" +
    '<circle class="am-glow" cx="12" cy="12" r="1.1" fill="#fffaf0"/>',
};

export type LeadRadarGlyphName = keyof typeof LEAD_RADAR_GLYPHS;
