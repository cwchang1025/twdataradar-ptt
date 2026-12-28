import { ASSET_VER, SITE_ORIGIN, escapeHtml, safeHttpUrl } from "../lib/r2";
import { renderPttLayout } from "../shell/layout";
import type {
  BoardInfo,
  ClientRegionGroup,
  MarketItem,
  MarketPayload,
  MarketPost,
  MarketScope,
} from "../types";

export interface RegionGroupDef {
  id: string;
  label: string;
  cities: readonly string[];
}

export interface CityMetaDef {
  city: string;
  slug: string;
  short: string;
  regionId: string;
  tradeTitle: string;
  swapTitle: string;
  giveTitle: string;
  tradeSummary: string;
  swapSummary: string;
  giveSummary: string;
  tradeIntro: string;
  swapIntro: string;
  giveIntro: string;
}

export interface MarketSeoPageConfig {
  slug: string;
  scope: MarketScope;
  parentName: string;
  parentPath: string;
  shortName: string;
  title: string;
  h1: string;
  metaSummary: string;
  intro: string;
  defaultCity?: string;
  defaultCategory?: string;
  includeCityRules?: boolean;
  filter: (it: MarketItem) => boolean;
}

export const REGION_GROUPS: readonly RegionGroupDef[] = [
  { id: "north-core", label: "北北基", cities: ["台北市", "新北市", "基隆市"] },
  { id: "taozhumiao", label: "桃竹苗", cities: ["桃園市", "新竹地區", "苗栗縣"] },
  { id: "central", label: "中彰投", cities: ["台中市", "彰化縣", "南投縣"] },
  { id: "yunjianan", label: "雲嘉南", cities: ["雲林縣", "嘉義地區", "台南市"] },
  { id: "gaoping", label: "高屏", cities: ["高雄市", "屏東縣"] },
  { id: "east-islands", label: "宜花東離島", cities: ["宜蘭縣", "花蓮縣", "台東縣", "澎湖縣"] },
] as const;

export const CITY_META: readonly CityMetaDef[] = [
  {
    city: "台北市",
    slug: "taipei",
    short: "台北",
    regionId: "north-core",
    tradeTitle: "台北市二手交易｜PTT 台北 13 板二手買賣｜TW Data Radar",
    swapTitle: "台北市以物易物｜PTT 台北 13 板換物交換｜TW Data Radar",
    giveTitle: "台北市免費贈送｜PTT 台北 13 板即時贈物｜TW Data Radar",
    tradeSummary: "集中收錄台北 13 個地方板二手出售，支援捷運站與行政區快篩。",
    swapSummary: "彙整台北 13 個地方板換飲料、衛生紙與生活用品交換貼文，支援捷運站快篩。",
    giveSummary: "追蹤台北 13 個地方板免費贈送與置底推文，自動排除已贈出並標示捷運站。",
    tradeIntro:
      "集中收錄 PTT 台北市 13 個地方板（大安、信義、中山、中正、松山、內湖、文山、士林、北投、南港、大同、萬華與台北板）的二手出售物件，自動拆解一文多賣，支援同賣家依 ID 摺疊顯示、封鎖特定賣家 ID 與收藏清單。",
    swapIntro:
      "彙整 PTT 台北市 13 個地方板的以物易物、換飲料、衛生紙與生活用品互惠交換貼文與置底推文，清楚標示面交路名與鄰近捷運站點。",
    giveIntro:
      "跨板追蹤 PTT 台北市 13 個地方板的免費贈送文章與置底集中串推文，自動過濾已贈出貼文並標示面交路名、鄰近捷運站與自取注意事項。",
  },
  {
    city: "新北市",
    slug: "new-taipei",
    short: "新北",
    regionId: "north-core",
    tradeTitle: "新北市二手交易｜PTT 新北 16 板二手買賣｜TW Data Radar",
    swapTitle: "新北市以物易物｜PTT 新北 16 板換物交換｜TW Data Radar",
    giveTitle: "新北市免費贈送｜PTT 新北 16 板即時贈物｜TW Data Radar",
    tradeSummary: "收錄板橋雙和新店淡水林口汐止等新北 16 板二手出售與置底推文，快速篩選。",
    swapSummary: "彙整板橋雙和新店三重蘆洲淡水等新北 16 板換飲料與生活用品交換貼文。",
    giveSummary: "追蹤板橋雙和新店三重蘆洲淡水等新北 16 板免費贈送，快速找生活圈自取物。",
    tradeIntro:
      "集中收錄 PTT 新北市 16 個地方板（板橋、雙和、新店、新莊、三重蘆洲、淡水、林口、汐止、土城、三峽、樹林、泰山、五股八里、東北角、北海岸與深石坪）的二手出售與置底集中串推文，支援捷運站與行政區快篩。",
    swapIntro:
      "跨板彙整 PTT 新北市 16 個地方板的以物易物與交換貼文，涵蓋板橋、雙和、新店、新莊、三重蘆洲、淡水、汐止、林口等區域，支援捷運站與行政區快篩。",
    giveIntro:
      "跨板追蹤 PTT 新北市 16 個地方板的免費贈物文章與置底推文，涵蓋板橋、雙和、新店、新莊、三重蘆洲、淡水、汐止、林口與東北角／北海岸，快速找尋生活圈免費自取物。",
  },
  {
    city: "基隆市",
    slug: "keelung",
    short: "基隆",
    regionId: "north-core",
    tradeTitle: "基隆市二手交易｜PTT 基隆板二手買賣｜TW Data Radar",
    swapTitle: "基隆市以物易物｜PTT 基隆板換物交換｜TW Data Radar",
    giveTitle: "基隆市免費贈送｜PTT 基隆板即時贈物｜TW Data Radar",
    tradeSummary: "集中收錄 PTT 基隆板二手出售貼文，支援金額排序與行政區細篩。",
    swapSummary: "整理 PTT 基隆板換飲料、衛生紙與生活用品交換貼文，標註行政區與車站。",
    giveSummary: "追蹤 PTT 基隆板免費贈送貼文，自動排除已贈出並整理自取與可寄送條件。",
    tradeIntro:
      "集中收錄 PTT 基隆板（Keelung）的二手出售貼文，自動拆解一文多賣並標註七堵、仁愛、中正等行政區與台鐵站點。",
    swapIntro:
      "整理 PTT 基隆板（Keelung）的以物易物與互惠交換貼文，標註七堵、仁愛、中正等行政區、台鐵站點與可寄送條件。",
    giveIntro:
      "即時追蹤 PTT 基隆板（Keelung）的免費贈送文章，自動排除已贈出物件並遮蔽個人電話與 LINE ID，協助快速查詢基隆在地免費自取與可寄送好物。",
  },
  {
    city: "桃園市",
    slug: "taoyuan",
    short: "桃園",
    regionId: "taozhumiao",
    tradeTitle: "桃園市二手交易｜PTT 桃園中壢二手買賣｜TW Data Radar",
    swapTitle: "桃園市以物易物｜PTT 桃園中壢換物交換｜TW Data Radar",
    giveTitle: "桃園市免費贈送｜PTT 桃園中壢贈物｜TW Data Radar",
    tradeSummary: "同步收錄桃園板與中壢板獨立出售文與置底交易推文，支援機捷台鐵站快篩。",
    swapSummary: "彙整桃園板與中壢板以物易物與換飲料貼文，支援機捷與行政區快篩。",
    giveSummary: "追蹤桃園板與中壢板免費贈送與置底推文，支援機場捷運站與行政區快篩。",
    tradeIntro:
      "同步彙整 PTT 桃園板（Taoyuan，含週末買賣文與置底交易區）及中壢板（ChungLi，含置底推文）之二手出售物件，支援機場捷運、台鐵站搜尋與行政區切換。",
    swapIntro:
      "同步彙整 PTT 桃園板（Taoyuan）與中壢板（ChungLi）的以物易物、換飲料與衛生紙交換貼文及置底推文，支援機捷、台鐵站搜尋與行政區篩選。",
    giveIntro:
      "同步彙整 PTT 桃園板（Taoyuan）與中壢板（ChungLi）的免費贈送文章與置底推文，自動排除已贈出狀態並標註面交地點與機捷站。",
  },
  {
    city: "新竹地區",
    slug: "hsinchu",
    short: "新竹",
    regionId: "taozhumiao",
    tradeTitle: "新竹二手交易｜PTT 新竹竹北二手買賣｜TW Data Radar",
    swapTitle: "新竹以物易物｜PTT 新竹竹北換物交換｜TW Data Radar",
    giveTitle: "新竹免費贈送｜PTT 新竹地方板即時贈物｜TW Data Radar",
    tradeSummary: "彙整新竹市與竹北等新竹縣鄉鎮二手出售，支援行政區與台鐵高鐵快篩。",
    swapSummary: "整理新竹地方板換飲料與生活用品交換貼文，標註竹科與竹北面交資訊。",
    giveSummary: "追蹤新竹地方板免費贈送貼文，自動排除已贈出並標註竹科與市區面交地點。",
    tradeIntro:
      "彙整 PTT 新竹地方板（Hsinchu）之二手出售與置底交易推文，自動辨識東區、北區、竹北市等行政區與台鐵／高鐵新竹站點。",
    swapIntro:
      "整理 PTT 新竹地方板（Hsinchu）之以物易物與交換貼文，自動辨識東區、北區、竹北市等區域與竹科周邊面交地標。",
    giveIntro:
      "即時追蹤 PTT 新竹地方板（Hsinchu）免費贈送與自取貼文，自動過濾已贈出並標示竹科、市區與竹北交界面交資訊。",
  },
  {
    city: "苗栗縣",
    slug: "miaoli",
    short: "苗栗",
    regionId: "taozhumiao",
    tradeTitle: "苗栗縣二手交易｜PTT 苗栗板二手買賣｜TW Data Radar",
    swapTitle: "苗栗縣以物易物｜PTT 苗栗板換物交換｜TW Data Radar",
    giveTitle: "苗栗縣免費贈送｜PTT 苗栗板即時贈物｜TW Data Radar",
    tradeSummary: "彙整 PTT 苗栗板二手出售貼文，標註苗栗市、頭份、竹南等鄉鎮市。",
    swapSummary: "整理 PTT 苗栗板以物易物與交換貼文，標註頭份、竹南與苗栗市地標。",
    giveSummary: "追蹤 PTT 苗栗板免費贈送貼文，自動排除已贈出並標註面交地點與可寄送條件。",
    tradeIntro:
      "集中整理 PTT 苗栗板（Miaoli）二手出售資訊，自動萃取苗栗市、頭份、竹南等鄉鎮市區與車站地標。",
    swapIntro:
      "整理 PTT 苗栗板（Miaoli）以物易物與生活用品交換資訊，標註頭份、竹南、苗栗市面交地點與可寄送條件。",
    giveIntro:
      "即時追蹤 PTT 苗栗板（Miaoli）免費贈送物件，整理頭份、竹南、苗栗市面交自取與寄送條件。",
  },
  {
    city: "台中市",
    slug: "taichung",
    short: "台中",
    regionId: "central",
    tradeTitle: "台中市二手交易｜PTT 台中板二手買賣｜TW Data Radar",
    swapTitle: "台中市以物易物｜PTT 台中板換物交換｜TW Data Radar",
    giveTitle: "台中市免費贈送｜PTT 台中板即時贈物｜TW Data Radar",
    tradeSummary: "收錄台中板交易、商業與置底交易推文，自動拆解多品項並標示行政區與捷運站。",
    swapSummary: "彙整 PTT 台中板以物易物與換飲料交換貼文，標示行政區與中捷站點。",
    giveSummary: "追蹤 PTT 台中板免費贈物與置底推文，自動拆單並整理台中各區自取資訊。",
    tradeIntro:
      "集中收錄 PTT 台中板（TaichungBun）之交易、個人商業出清與置底交易推文，自動拆解一文多賣並正規化西屯、北屯、南屯等行政區與中捷／台鐵／高鐵站點。",
    swapIntro:
      "彙整 PTT 台中板（TaichungBun）的以物易物、換飲料與衛生紙交換貼文及置底推文，正規化西屯、北屯、南屯等行政區與中捷／台鐵站點。",
    giveIntro:
      "即時追蹤 PTT 台中板（TaichungBun）的免費贈送文章與置底推文，自動排除已贈出並整理中捷站點、行政區面交地標與搬運限制。",
  },
  {
    city: "彰化縣",
    slug: "changhua",
    short: "彰化",
    regionId: "central",
    tradeTitle: "彰化縣二手交易｜PTT 彰化板二手買賣｜TW Data Radar",
    swapTitle: "彰化縣以物易物｜PTT 彰化板換物交換｜TW Data Radar",
    giveTitle: "彰化縣免費贈送｜PTT 彰化板即時贈物｜TW Data Radar",
    tradeSummary: "彙整 PTT 彰化板二手出售貼文，標註彰化市、員林、鹿港等鄉鎮市。",
    swapSummary: "整理 PTT 彰化板以物易物與交換貼文，標註彰化市與員林等面交地點。",
    giveSummary: "追蹤 PTT 彰化板免費贈送物件，自動排除已贈出並整理面交與可寄送資訊。",
    tradeIntro:
      "集中收錄 PTT 彰化板（ChangHua）之二手出售貼文，支援彰化市、員林市等行政區與車站面交篩選。",
    swapIntro:
      "整理 PTT 彰化板（ChangHua）的以物易物與交換貼文，支援彰化市、員林市等鄉鎮市區與車站面交篩選。",
    giveIntro:
      "即時追蹤 PTT 彰化板（ChangHua）免費贈送與自取貼文，排除已贈出狀態並協助快速查詢在地贈物。",
  },
  {
    city: "南投縣",
    slug: "nantou",
    short: "南投",
    regionId: "central",
    tradeTitle: "南投縣二手交易｜PTT 南投板二手買賣｜TW Data Radar",
    swapTitle: "南投縣以物易物｜PTT 南投板換物交換｜TW Data Radar",
    giveTitle: "南投縣免費贈送｜PTT 南投板即時贈物｜TW Data Radar",
    tradeSummary: "彙整 PTT 南投板二手出售貼文，標註草屯、埔里、南投市等鄉鎮市。",
    swapSummary: "整理 PTT 南投板以物易物與交換貼文，標註草屯、埔里與南投市面交地標。",
    giveSummary: "追蹤 PTT 南投板免費贈送貼文，自動排除已贈出並標示自取或可寄送條件。",
    tradeIntro:
      "集中整理 PTT 南投板（Nantou）二手出售資訊，自動正規化南投市、草屯、埔里等鄉鎮面交地點。",
    swapIntro:
      "整理 PTT 南投板（Nantou）以物易物與生活用品交換資訊，正規化草屯、埔里、南投市等鄉鎮面交地點。",
    giveIntro:
      "即時整理 PTT 南投板（Nantou）免費贈送貼文，方便南投各地板友查詢可自取或可寄送物件。",
  },
  {
    city: "雲林縣",
    slug: "yunlin",
    short: "雲林",
    regionId: "yunjianan",
    tradeTitle: "雲林縣二手交易｜PTT 雲林板二手買賣｜TW Data Radar",
    swapTitle: "雲林縣以物易物｜PTT 雲林板換物交換｜TW Data Radar",
    giveTitle: "雲林縣免費贈送｜PTT 雲林板即時贈物｜TW Data Radar",
    tradeSummary: "彙整 PTT 雲林板二手出售貼文，標註斗六、虎尾、西螺等鄉鎮市與高鐵站。",
    swapSummary: "整理 PTT 雲林板以物易物與交換貼文，標註斗六與虎尾面交地點。",
    giveSummary: "追蹤 PTT 雲林板免費贈送貼文，自動排除已贈出並整理斗六、虎尾等地自取條件。",
    tradeIntro:
      "集中收錄 PTT 雲林板（Yunlin）之二手出售貼文，支援斗六、虎尾等鄉鎮與高鐵／台鐵車站查詢。",
    swapIntro:
      "整理 PTT 雲林板（Yunlin）之以物易物與交換貼文，標註斗六、虎尾、西螺等鄉鎮與車站面交資訊。",
    giveIntro:
      "即時追蹤 PTT 雲林板（Yunlin）免費贈送資訊，協助快速找尋雲林各鄉鎮市區免費自取與寄送好物。",
  },
  {
    city: "嘉義地區",
    slug: "chiayi",
    short: "嘉義",
    regionId: "yunjianan",
    tradeTitle: "嘉義二手交易｜PTT 嘉義板二手買賣｜TW Data Radar",
    swapTitle: "嘉義以物易物｜PTT 嘉義板換物交換｜TW Data Radar",
    giveTitle: "嘉義免費贈送｜PTT 嘉義板即時贈物｜TW Data Radar",
    tradeSummary: "彙整 PTT 嘉義板二手出售貼文，標註嘉義東西區、民雄與高鐵嘉義站。",
    swapSummary: "整理 PTT 嘉義板以物易物與交換貼文，標註東西區與民雄面交資訊。",
    giveSummary: "追蹤 PTT 嘉義板免費贈送貼文，自動排除已贈出並標註市區與鄰近鄉鎮自取點。",
    tradeIntro:
      "集中整理 PTT 嘉義地方板（Chiayi）二手出售資訊，涵蓋嘉義市東區、西區及太保、民雄等鄉鎮市面交地標。",
    swapIntro:
      "整理 PTT 嘉義地方板（Chiayi）以物易物與交換資訊，涵蓋東區、西區及太保、民雄等地標。",
    giveIntro:
      "即時追蹤 PTT 嘉義地方板（Chiayi）免費贈送物件，自動排除已送出並整理面交地點與寄送條件。",
  },
  {
    city: "台南市",
    slug: "tainan",
    short: "台南",
    regionId: "yunjianan",
    tradeTitle: "台南市二手交易｜PTT 台南板二手買賣｜TW Data Radar",
    swapTitle: "台南市以物易物｜PTT 台南板換物交換｜TW Data Radar",
    giveTitle: "台南市免費贈送｜PTT 台南板即時贈物｜TW Data Radar",
    tradeSummary: "收錄台南板一般出售文與置底集中串推文，支援行政區與車站查詢。",
    swapSummary: "彙整 PTT 台南板以物易物與換飲料交換貼文，標示行政區與車站地標。",
    giveSummary: "追蹤 PTT 台南板免費贈物與贈票資訊，自動排除已送出並標註台南行政區。",
    tradeIntro:
      "集中收錄 PTT 台南板（Tainan）的一般交易文，並同步解析置底集中串推文，自動拆解多品項並正規化永康、東區等行政區與車站地標。",
    swapIntro:
      "彙整 PTT 台南板（Tainan）的以物易物、換飲料與衛生紙交換貼文及置底推文，正規化永康、東區、中西區等面交地標。",
    giveIntro:
      "即時彙整 PTT 台南板（Tainan）的免費贈物與贈票文章，自動過濾已送出貼文並標記行政區與可寄送條件，點選原文即可站內信聯繫。",
  },
  {
    city: "高雄市",
    slug: "kaohsiung",
    short: "高雄",
    regionId: "gaoping",
    tradeTitle: "高雄市二手交易｜PTT 高雄板二手買賣｜TW Data Radar",
    swapTitle: "高雄市以物易物｜PTT 高雄板換物交換｜TW Data Radar",
    giveTitle: "高雄市免費贈送｜PTT 高雄板即時贈物｜TW Data Radar",
    tradeSummary: "收錄高雄板置底交易區出售推文，支援高捷輕軌站與行政區查詢。",
    swapSummary: "彙整 PTT 高雄板以物易物與換飲料交換貼文，支援高捷輕軌站查詢。",
    giveSummary: "追蹤 PTT 高雄板免費贈物貼文，自動排除已贈出並標示高捷輕軌站與行政區。",
    tradeIntro:
      "集中收錄 PTT 高雄板（Kaohsiung）的置底交易區出售推文，清楚標示高雄捷運與輕軌站點及各行政區面交地標。",
    swapIntro:
      "彙整 PTT 高雄板（Kaohsiung）的以物易物與交換貼文及置底推文，清楚標示高雄捷運與輕軌站點及各行政區面交地標。",
    giveIntro:
      "即時彙整 PTT 高雄板（Kaohsiung）的免費贈送文章與置底推文，自動過濾已贈出與洽中狀態，並清楚標示高雄捷運與輕軌站點及各行政區自取資訊。",
  },
  {
    city: "屏東縣",
    slug: "pingtung",
    short: "屏東",
    regionId: "gaoping",
    tradeTitle: "屏東縣二手交易｜PTT 屏東板二手買賣｜TW Data Radar",
    swapTitle: "屏東縣以物易物｜PTT 屏東板換物交換｜TW Data Radar",
    giveTitle: "屏東縣免費贈送｜PTT 屏東板即時贈物｜TW Data Radar",
    tradeSummary: "彙整 PTT 屏東板二手出售貼文，標註屏東市、潮州、東港等鄉鎮與車站。",
    swapSummary: "整理 PTT 屏東板以物易物與交換貼文，標註屏東市、潮州與東港地標。",
    giveSummary: "追蹤 PTT 屏東板免費贈送貼文，自動排除已贈出並標示自取地點與寄送條件。",
    tradeIntro:
      "集中收錄 PTT 屏東板（PingTung）二手出售資訊，自動辨識屏東市、潮州、東港等鄉鎮與台鐵車站面交地標。",
    swapIntro:
      "整理 PTT 屏東板（PingTung）以物易物與生活用品交換資訊，辨識屏東市、潮州、東港等鄉鎮面交地點。",
    giveIntro:
      "即時整理 PTT 屏東板（PingTung）免費贈送物件，協助查詢屏東各地免費自取與可寄送物品。",
  },
  {
    city: "宜蘭縣",
    slug: "yilan",
    short: "宜蘭",
    regionId: "east-islands",
    tradeTitle: "宜蘭縣二手交易｜PTT 宜蘭板二手買賣｜TW Data Radar",
    swapTitle: "宜蘭縣以物易物｜PTT 宜蘭板換物交換｜TW Data Radar",
    giveTitle: "宜蘭縣免費贈送｜PTT 宜蘭板即時贈物｜TW Data Radar",
    tradeSummary: "彙整 PTT 宜蘭板二手出售貼文，標註宜蘭市、羅東、礁溪等鄉鎮與車站。",
    swapSummary: "整理 PTT 宜蘭板以物易物與交換貼文，標註宜蘭市、羅東與礁溪地點。",
    giveSummary: "追蹤 PTT 宜蘭板免費贈送貼文，自動排除已贈出並標示宜蘭各地面交條件。",
    tradeIntro:
      "集中收錄 PTT 宜蘭板（I-Lan）之二手出售資訊，支援宜蘭市、羅東鎮等行政區與台鐵站點篩選。",
    swapIntro:
      "整理 PTT 宜蘭板（I-Lan）之以物易物與交換資訊，支援宜蘭市、羅東鎮與礁溪鄉等地標查詢。",
    giveIntro:
      "即時追蹤 PTT 宜蘭板（I-Lan）免費贈送與自取貼文，自動排除已贈出並提供清楚面交地點指引。",
  },
  {
    city: "花蓮縣",
    slug: "hualien",
    short: "花蓮",
    regionId: "east-islands",
    tradeTitle: "花蓮縣二手交易｜PTT 花蓮板二手買賣｜TW Data Radar",
    swapTitle: "花蓮縣以物易物｜PTT 花蓮板換物交換｜TW Data Radar",
    giveTitle: "花蓮縣免費贈送｜PTT 花蓮板即時贈物｜TW Data Radar",
    tradeSummary: "彙整 PTT 花蓮板二手出售貼文，標註花蓮市、吉安與車站面交資訊。",
    swapSummary: "整理 PTT 花蓮板以物易物與交換貼文，標註花蓮市與吉安面交地點。",
    giveSummary: "追蹤 PTT 花蓮板免費贈送貼文，自動排除已贈出並整理市區自取與可寄送條件。",
    tradeIntro:
      "集中整理 PTT 花蓮板（Hualien）二手出售貼文，自動萃取花蓮市、吉安鄉與車站面交地標。",
    swapIntro:
      "整理 PTT 花蓮板（Hualien）以物易物與交換貼文，標註花蓮市、吉安鄉與車站面交地標。",
    giveIntro:
      "即時追蹤 PTT 花蓮板（Hualien）免費贈送物件，自動排除已送出並整理面交與可寄送資訊。",
  },
  {
    city: "台東縣",
    slug: "taitung",
    short: "台東",
    regionId: "east-islands",
    tradeTitle: "台東縣二手交易｜PTT 台東板二手買賣｜TW Data Radar",
    swapTitle: "台東縣以物易物｜PTT 台東板換物交換｜TW Data Radar",
    giveTitle: "台東縣免費贈送｜PTT 台東板即時贈物｜TW Data Radar",
    tradeSummary: "彙整 PTT 台東板二手出售貼文，標註台東市與各地面交／可寄送資訊。",
    swapSummary: "整理 PTT 台東板以物易物與交換貼文，標註台東市面交與寄送條件。",
    giveSummary: "追蹤 PTT 台東板免費贈送貼文，自動排除已贈出並標示台東在地自取點。",
    tradeIntro:
      "集中收錄 PTT 台東板（Taitung）二手出售資訊，支援台東市及各鄉鎮市區查詢與金額排序。",
    swapIntro:
      "整理 PTT 台東板（Taitung）以物易物與交換資訊，標註台東市與各鄉鎮市區面交條件。",
    giveIntro:
      "即時追蹤 PTT 台東板（Taitung）免費贈送貼文，自動排除已送出並標示可面交或可寄送條件。",
  },
  {
    city: "澎湖縣",
    slug: "penghu",
    short: "澎湖",
    regionId: "east-islands",
    tradeTitle: "澎湖縣二手交易｜PTT 澎湖板二手買賣｜TW Data Radar",
    swapTitle: "澎湖縣以物易物｜PTT 澎湖板換物交換｜TW Data Radar",
    giveTitle: "澎湖縣免費贈送｜PTT 澎湖板即時贈物｜TW Data Radar",
    tradeSummary: "彙整 PTT 澎湖板二手出售貼文，標註馬公與湖西等地自取與寄送資訊。",
    swapSummary: "整理 PTT 澎湖板以物易物與交換貼文，標註馬公與湖西面交資訊。",
    giveSummary: "追蹤 PTT 澎湖板免費贈送貼文，自動排除已贈出並標示馬公面交地點。",
    tradeIntro:
      "集中收錄 PTT 澎湖板（PH-sea）二手出售貼文，協助快速搜尋馬公、湖西等鄉市面交與離島寄送物件。",
    swapIntro:
      "整理 PTT 澎湖板（PH-sea）以物易物與交換貼文，標註馬公、湖西等鄉市面交與離島寄送資訊。",
    giveIntro:
      "即時追蹤 PTT 澎湖板（PH-sea）免費贈送物件，自動過濾已贈出狀態並整理澎湖在地自取資訊。",
  },
] as const;

export const CITY_ORDER = REGION_GROUPS.flatMap((g) => g.cities);
export const CITY_META_BY_CITY: Record<string, CityMetaDef> = Object.fromEntries(
  CITY_META.map((c) => [c.city, c])
);
export const CITY_SHORT: Record<string, string> = Object.fromEntries(
  CITY_META.map((c) => [c.city, c.short])
);

export function buildClientRegionGroups(): ClientRegionGroup[] {
  return REGION_GROUPS.map((g) => ({
    id: g.id,
    label: g.label,
    cities: g.cities.map((c) => ({
      city: c,
      short: CITY_SHORT[c] || c,
    })),
  }));
}

export function isLocalBoard(b: BoardInfo | undefined | null): boolean {
  return Boolean(
    b &&
      !b.isNationwide &&
      b.city &&
      b.city !== "全國" &&
      CITY_META_BY_CITY[b.city]
  );
}

export function getActiveCitiesFromBoards(boards: BoardInfo[] | undefined | null): Set<string> {
  const set = new Set<string>();
  for (const b of boards || []) {
    if (isLocalBoard(b)) set.add(b.city);
  }
  return set;
}

const INTENT_META: Record<string, { label: string; cls: string }> = {
  free: { label: "免費贈送", cls: "intent-free" },
  sell: { label: "二手出售", cls: "intent-sell" },
  swap: { label: "以物易物", cls: "intent-swap" },
};

const CATEGORY_SEO_PAGES: MarketSeoPageConfig[] = [
  {
    slug: "trade/appliances",
    scope: "trade",
    parentName: "二手交易列表",
    parentPath: "/ptt/trade/",
    shortName: "二手家電",
    title: "PTT 地方板二手家電｜冷氣冰箱與小家電｜TW Data Radar",
    h1: "PTT 地方板二手家電即時買賣列表",
    metaSummary: "彙整地方板二手除濕機、電風扇、微波爐、冰箱等家電，標註自取限制。",
    intro:
      "彙整 PTT 各地方板的二手家電交易資訊（除濕機、電風扇、微波爐、冰箱、洗衣機與廚房小家電），自動標註自取樓層限制與面交區域，免逐板翻找。",
    defaultCategory: "家電",
    filter: (it) => it.intent === "sell" && it.category === "家電",
  },
  {
    slug: "trade/furniture",
    scope: "trade",
    parentName: "二手交易列表",
    parentPath: "/ptt/trade/",
    shortName: "二手家具",
    title: "PTT 地方板二手家具｜書桌椅櫃與收納｜TW Data Radar",
    h1: "PTT 地方板二手家具即時買賣列表",
    metaSummary: "整理地方板二手書桌、電腦椅、床架、沙發與收納櫃，輕鬆查詢面交搬運。",
    intro:
      "彙整 PTT 各縣市地方板的二手家具出清資訊（書桌、電腦椅、床架、沙發、IKEA 收納櫃），清楚整理自取與搬運條件，適合租屋族與搬家出清快速比價。",
    defaultCategory: "家具",
    filter: (it) => it.intent === "sell" && it.category === "家具",
  },
  {
    slug: "trade/3c",
    scope: "trade",
    parentName: "二手交易列表",
    parentPath: "/ptt/trade/",
    shortName: "二手 3C／影音",
    title: "PTT 地方板二手 3C 影音｜電腦螢幕耳機｜TW Data Radar",
    h1: "PTT 地方板二手 3C／影音商品買賣列表",
    metaSummary: "集中收錄地方板二手電腦周邊、螢幕、耳機與手機配件，支援金額排序查詢。",
    intro:
      "集中整理 PTT 各地方板的二手 3C 電腦周邊、螢幕、耳機、主機與手機配件買賣貼文，支援金額排序與車站面交查詢。",
    defaultCategory: "3C/影音",
    filter: (it) => it.intent === "sell" && it.category === "3C/影音",
  },
];

export const MARKET_SEO_PAGES: MarketSeoPageConfig[] = [
  ...CITY_META.map(
    (c): MarketSeoPageConfig => ({
      slug: `trade/${c.slug}`,
      scope: "trade",
      parentName: "二手交易列表",
      parentPath: "/ptt/trade/",
      shortName: `${c.city}二手交易`,
      title: c.tradeTitle,
      h1: `${c.city} PTT 二手交易即時彙整`,
      metaSummary: c.tradeSummary,
      intro: c.tradeIntro,
      defaultCity: c.city,
      includeCityRules: true,
      filter: (it) =>
        it.intent === "sell" &&
        it.category !== "票券/點數" &&
        Array.isArray(it.cities) &&
        it.cities.includes(c.city),
    })
  ),
  ...CATEGORY_SEO_PAGES,
  ...CITY_META.map(
    (c): MarketSeoPageConfig => ({
      slug: `swap/${c.slug}`,
      scope: "swap",
      parentName: "以物易物列表",
      parentPath: "/ptt/swap/",
      shortName: `${c.city}以物易物`,
      title: c.swapTitle,
      h1: `${c.city} PTT 地方板以物易物即時彙整`,
      metaSummary: c.swapSummary,
      intro: c.swapIntro,
      defaultCity: c.city,
      includeCityRules: true,
      filter: (it) =>
        it.intent === "swap" &&
        Array.isArray(it.cities) &&
        it.cities.includes(c.city),
    })
  ),
  ...CITY_META.map(
    (c): MarketSeoPageConfig => ({
      slug: `give/${c.slug}`,
      scope: "give",
      parentName: "免費贈送列表",
      parentPath: "/ptt/give/",
      shortName: `${c.city}免費贈送`,
      title: c.giveTitle,
      h1: `${c.city} PTT 地方板免費贈送即時彙整`,
      metaSummary: c.giveSummary,
      intro: c.giveIntro,
      defaultCity: c.city,
      filter: (it) =>
        it.intent === "free" &&
        Array.isArray(it.cities) &&
        it.cities.includes(c.city),
    })
  ),
];

export function normalizeAuthorId(raw: unknown): string {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s || s === "—" || s === "-") return "";
  return s;
}

export interface CollapsedMarketEntry {
  item: MarketItem;
  otherCount: number;
  groupScopeLabel: string;
}

export function computeAuthorScopeLabel(items: MarketItem[]): string {
  const uniqueBoards = new Set<string>();
  const uniquePosts = new Set<string>();
  for (const it of items) {
    if (it.postId) uniquePosts.add(it.postId);
    if (Array.isArray(it.boards) && it.boards.length > 0) {
      for (const b of it.boards) {
        if (b) uniqueBoards.add(b);
      }
    } else if (it.postId) {
      const boardPrefix = it.postId.split("-")[0];
      if (boardPrefix) uniqueBoards.add(boardPrefix);
    }
  }
  if (uniqueBoards.size > 1) return `跨 ${uniqueBoards.size} 板`;
  if (uniquePosts.size > 1) return `${uniquePosts.size} 篇`;
  return "同篇";
}

export function collapseMarketItemsByAuthor(items: MarketItem[]): CollapsedMarketEntry[] {
  const list = items || [];
  const groups = new Map<string, MarketItem[]>();
  for (const it of list) {
    const norm = normalizeAuthorId(it.author);
    if (!norm) continue;
    let arr = groups.get(norm);
    if (!arr) {
      arr = [];
      groups.set(norm, arr);
    }
    arr.push(it);
  }
  const seen = new Set<string>();
  const out: CollapsedMarketEntry[] = [];
  for (const it of list) {
    const norm = normalizeAuthorId(it.author);
    if (!norm) {
      out.push({ item: it, otherCount: 0, groupScopeLabel: "同篇" });
      continue;
    }
    if (seen.has(norm)) continue;
    seen.add(norm);
    const groupItems = groups.get(norm) || [it];
    out.push({
      item: it,
      otherCount: Math.max(0, groupItems.length - 1),
      groupScopeLabel: computeAuthorScopeLabel(groupItems),
    });
  }
  return out;
}

export function formatSsrResultCount(
  _totalItems: number,
  collapsedEntries: CollapsedMarketEntry[]
): string {
  const displayCount = collapsedEntries.length;
  if (displayCount === 0) return "顯示 0 筆";
  return displayCount > 24 ? `顯示 1–24 / 共 ${displayCount} 筆` : `顯示 ${displayCount} 筆`;
}

export function renderMarketToolbarLeftHtml(
  totalItems: number,
  collapsedEntries: CollapsedMarketEntry[]
): string {
  const resultCountText = formatSsrResultCount(totalItems, collapsedEntries);
  const hiddenCount = Math.max(0, totalItems - collapsedEntries.length);
  return `        <div class="toolbar-left">
          <span class="result-count" id="result-count">${escapeHtml(resultCountText)}</span>
          <span id="collapsed-summary-badge" class="collapsed-summary-badge num${
            hiddenCount > 0 ? "" : " hidden"
          }">${hiddenCount > 0 ? `已摺疊同賣家 ${hiddenCount} 件` : ""}</span>
          <button type="button" id="blocked-hidden-hint" class="blocked-hidden-hint num hidden" title="點擊管理封鎖名單"></button>
          <span id="collapse-paused-hint" class="collapse-paused-hint hidden">搜尋／價格排序時已自動展開同賣家物件</span>
        </div>`;
}

export function getActiveMarketItems(
  items: MarketItem[],
  predicate?: (it: MarketItem) => boolean
): MarketItem[] {
  return (items || []).filter(
    (it) =>
      (it.status === "available" || it.status === "pending" || !it.status) &&
      (!predicate || predicate(it))
  );
}

export function formatPlaceText(str: unknown): string {
  return String(str ?? "")
    .replace(/股里[（(]五股八里[）)]/g, "五股八里")
    .replace(/股里/g, "五股八里");
}

export function formatTransitLabel(station: unknown): string {
  const s = String(station ?? "").trim();
  if (!s) return "";
  if (/^(?:捷運|台鐵|臺鐵|高鐵|輕軌|機捷)/.test(s) || /(?:車站|火車站|高鐵)/.test(s)) {
    return s.replace(/^臺鐵/, "台鐵");
  }
  return `捷運${s}`;
}

export function formatPriceDisplay(item: Pick<MarketItem, "intent" | "price" | "priceDisplay">): string {
  if (item.intent === "free") return "免費贈送";
  const raw = String(item.priceDisplay ?? "").trim();
  if (raw) {
    return raw
      .replace(/(NT\$\s*|\$\s*)(\d{4,})(?!\d)/g, (_, prefix: string, digits: string) => {
        return `${prefix}${Number(digits).toLocaleString("en-US")}`;
      })
      .replace(/(^|[^\d,./:-])(\d{4,})(\s*元)/g, (_, before: string, digits: string, unit: string) => {
        return `${before}${Number(digits).toLocaleString("en-US")}${unit}`;
      })
      .replace(/^(\d{4,})$/, (digits: string) => Number(digits).toLocaleString("en-US"));
  }
  if (typeof item.price === "number" && Number.isFinite(item.price) && item.price > 0) {
    return `$${item.price.toLocaleString("en-US")}`;
  }
  return "依原文";
}

export function formatMeetupSpots(spots: string[] | undefined | null, sep = "、"): string {
  if (!Array.isArray(spots) || spots.length === 0) return "";
  let hasDetailNote = false;
  const cleaned: string[] = [];
  const seen = new Set<string>();
  for (const raw of spots) {
    let text = formatPlaceText(raw).trim();
    if (!text) continue;
    if (/[（(]細址站內信約[）)]/.test(text)) {
      hasDetailNote = true;
      text = text.replace(/\s*[（(]細址站內信約[）)]\s*/g, "").trim();
    }
    if (text && !seen.has(text)) {
      seen.add(text);
      cleaned.push(text);
    }
  }
  const joined = cleaned.join(sep);
  if (!joined) return hasDetailNote ? "細址站內信約" : "";
  return hasDetailNote ? `${joined}（細址站內信約）` : joined;
}

export function renderSortSelectHtml(): string {
  return `          <select id="sort-select" class="sort-select filter-bar-sort" aria-label="排序方式">
            <option value="newest">最新刊登</option>
            <option value="price-asc">價格由低到高</option>
            <option value="price-desc">價格由高到低</option>
          </select>`;
}

export function renderPerPageSelectHtml(): string {
  return `          <select id="per-page-select" class="per-page-select sort-select" aria-label="每頁顯示筆數">
            <option value="24" selected>24 筆/頁</option>
            <option value="48">48 筆/頁</option>
            <option value="96">96 筆/頁</option>
          </select>`;
}

export function renderPaginationBarHtml(): string {
  return `        <nav id="pagination-bar" class="pagination-bar hidden" aria-label="商品列表分頁"></nav>`;
}

export function extractMarketSyncShort(payload: MarketPayload): string {
  return String(payload.LAST_SYNC || "").split(/[（(]/)[0].trim() || "剛更新";
}

export function formatMarketSyncDisplay(payload: MarketPayload): string {
  const short = extractMarketSyncShort(payload);
  if (!short || short === "剛更新" || short.endsWith("更新")) return short || "剛更新";
  return `${short} 更新`;
}

export function formatDistrictAndSpots(
  districts: string[] | undefined | null,
  spotsText: string,
  sep = " · "
): string {
  const formatted = (districts || []).map((d) => formatPlaceText(d)).filter(Boolean);
  const spots = String(spotsText || "").trim();
  if (formatted.length === 0) return spots;
  if (formatted.length === 1) {
    const d = formatted[0];
    const dShort = d.replace(/區$/, "");
    if (!spots) return d;
    if (spots.startsWith(d) || (dShort.length >= 2 && spots.startsWith(dShort))) {
      return spots;
    }
    return `${d}${sep}${spots}`;
  }
  const distJoined = formatted.join("／");
  return spots ? `${distJoined}${sep}${spots}` : distJoined;
}

export function hasNumericPrice(
  item: Pick<MarketItem, "intent" | "price" | "priceDisplay">
): boolean {
  if (typeof item.price === "number" && Number.isFinite(item.price) && item.price > 0) {
    return true;
  }
  return /\d/.test(String(item.priceDisplay ?? ""));
}

export function renderStaticItemCard(
  item: MarketItem,
  postsMap: Record<string, MarketPost>,
  index = 0,
  authorOtherCount = 0,
  groupScopeLabel = "同篇"
): string {
  const post = postsMap[item.postId] || {};
  const intentInfo = INTENT_META[item.intent] || INTENT_META.sell;
  const pttUrl = safeHttpUrl(post.pttUrl);
  const validImages = Array.isArray(item.images)
    ? Array.from(new Set(item.images.map((u) => safeHttpUrl(u)).filter((u): u is string => Boolean(u))))
    : [];
  const validImg = validImages[0] || null;
  const isPinned = item.sourceType === "pinned_push";
  const placeholderInner =
    `<span class="placeholder-emoji" aria-hidden="true">${isPinned ? "📌" : "📦"}</span>` +
    `<span class="placeholder-label">${escapeHtml(
      isPinned ? "置底集中串推文" : item.category || "生活雜物"
    )}</span>` +
    `<span class="placeholder-sub">${
      isPinned ? "文字刊登・點此看原推文" : "暫無預覽圖・點擊看詳情"
    }</span>`;
  const isHighPriority = index < 3;
  const fgLoadingAttr = isHighPriority ? `fetchpriority="high"` : `loading="lazy"`;
  const bgLoadingAttr = isHighPriority ? "" : ` loading="lazy"`;
  const isOnline = item.deliveryMode === "online";
  const isShippingOnly = item.deliveryMode === "shipping_only";
  const isShipping =
    !isOnline &&
    (isShippingOnly || item.deliveryMode === "meetup_shipping" || Boolean(item.shipping));
  const spots = formatMeetupSpots((item.meetupSpots || []).slice(0, 2), "／");
  const priceText = formatPriceDisplay(item);
  const validCities = Array.isArray(item.cities)
    ? item.cities.filter((c) => c && c !== "全國")
    : [];
  const primaryCity = validCities[0] || "";
  const cityShort = primaryCity
    ? CITY_SHORT[primaryCity] || primaryCity
    : isOnline || isShippingOnly || isShipping
    ? "全台"
    : "";
  const statusRibbonHtml =
    item.status === "pending"
      ? `<span class="status-ribbon status-pending">洽談中</span>`
      : item.status === "closed"
      ? `<span class="status-ribbon status-closed">已贈出／售出</span>`
      : "";
  const swapOverlayHtml =
    item.intent === "swap" ? `<span class="swap-tag-overlay">以物易物</span>` : "";
  const photoCountHtml =
    validImages.length > 0
      ? `<span class="photo-count-badge num">📷 ${validImages.length}</span>`
      : "";
  const cityOverlayHtml = cityShort
    ? `<span class="board-tag-overlay">${escapeHtml(cityShort)}</span>`
    : "";
  const mediaInnerHtml = validImg
    ? `<img class="card-media-bg" src="${escapeHtml(validImg)}" alt="" aria-hidden="true"${bgLoadingAttr} decoding="async" referrerpolicy="no-referrer" onerror="this.style.display='none'" />` +
      `<img class="card-media-fg" src="${escapeHtml(validImg)}" alt="${escapeHtml(item.title)}" ${fgLoadingAttr} decoding="async" referrerpolicy="no-referrer" onerror="this.onerror=null;var p=this.parentElement;if(p){var bg=p.querySelector('.card-media-bg');if(bg)bg.remove();var bc=p.querySelector('.photo-count-badge');if(bc)bc.remove();var ph=p.querySelector('.media-placeholder');if(ph)ph.classList.remove('hidden');}this.remove()" />` +
      `<div class="media-placeholder hidden${isPinned ? " is-pinned" : ""}">${placeholderInner}</div>`
    : `<div class="media-placeholder${isPinned ? " is-pinned" : ""}">${placeholderInner}</div>`;
  const mediaHtml = `<div class="card-media">${mediaInnerHtml}${cityOverlayHtml}${swapOverlayHtml}${statusRibbonHtml}${photoCountHtml}</div>`;

  const footerLinkHtml = pttUrl
    ? `<a class="card-ptt-link origin-text-link origin-pill-link num" href="${escapeHtml(
        pttUrl
      )}" target="_blank" rel="nofollow noopener noreferrer">原文 ↗</a>`
    : `<span class="ptt-link is-disabled">站內信查詢</span>`;
  const conditionText = String(item.condition || "").trim();
  const conditionChip = conditionText
    ? `<span class="condition-chip card-condition-chip">${escapeHtml(conditionText)}</span>`
    : "";

  const placeDistricts =
    Array.isArray(item.districts) && item.districts.length > 0
      ? item.districts
      : validCities.map((c) => CITY_SHORT[c] || c);
  const firstMrt =
    !isOnline && !isShippingOnly && Array.isArray(item.mrtStations) && item.mrtStations.length > 0
      ? formatTransitLabel(item.mrtStations[0])
      : "";
  const primaryPlaceText = isOnline
    ? "線上轉贈（無須面交）"
    : isShippingOnly
    ? "僅寄送／店到店（無須面交）"
    : firstMrt || formatDistrictAndSpots(placeDistricts, spots, " · ");
  const placePrefix = isOnline ? "🌐 " : isShippingOnly ? "📦 " : "📍 ";

  const priceCls =
    item.intent === "free"
      ? " is-free"
      : item.intent === "swap"
      ? " is-swap"
      : hasNumericPrice(item)
      ? ""
      : " is-muted";
  const constraintHtml = item.pickupConstraints
    ? `<span class="constraint-chip">⚠ ${escapeHtml(item.pickupConstraints)}</span>`
    : "";
  const authorCollapsePill =
    authorOtherCount > 0
      ? `<span class="bundle-btn author-bundle-btn"><span>此賣家還有 ${authorOtherCount} 件（${escapeHtml(
          groupScopeLabel
        )}）</span><span class="bundle-arrow" aria-hidden="true">▸</span></span>`
      : "";
  const favBtnHtml = `<button type="button" class="fav-icon-btn fav-pill-btn" data-fav-toggle="${escapeHtml(
    item.id
  )}" aria-pressed="false" aria-label="加入收藏" title="加入收藏"><span class="fav-btn-star" aria-hidden="true">☆</span><span class="fav-btn-label">收藏</span></button>`;
  const authorNorm = normalizeAuthorId(item.author);
  const authorIdHtml = authorNorm
    ? `<span class="author-meta-id mono" title="賣家 ID：${escapeHtml(
        item.author
      )}">@${escapeHtml(item.author)}</span>`
    : "";
  const closedCls = item.status === "closed" ? " is-closed" : "";
  return (
    `<article class="item-card ssg-card${closedCls}">` +
    `${mediaHtml}` +
    `<div class="card-content">` +
    `<div class="card-title card-title-heading">${escapeHtml(item.title)}</div>` +
    `<div class="card-price-row">` +
    `<strong class="price-text card-price num${priceCls}">${escapeHtml(priceText)}</strong>` +
    `${conditionChip}` +
    `</div>` +
    `<div class="card-meta-pills">` +
    `${
      primaryPlaceText
        ? `<span class="meta-pill-neutral card-meetup-line" title="${escapeHtml(
            primaryPlaceText
          )}">${placePrefix}${escapeHtml(primaryPlaceText)}</span>`
        : ""
    }` +
    `${constraintHtml}` +
    `${authorCollapsePill}` +
    `</div>` +
    `<div class="card-footer-row card-footer">` +
    `<div class="author-meta">` +
    `<span class="author-meta-time num">${escapeHtml(item.postedShort || "")}</span>` +
    `${authorIdHtml}` +
    `</div>` +
    `<div class="card-footer-actions card-actions">${favBtnHtml}${footerLinkHtml}</div>` +
    `</div>` +
    `</div>` +
    `</article>`
  );
}

export function renderBoardRulesTable(
  boards: BoardInfo[],
  cityFilter: string | null = null
): string {
  const filtered = (boards || []).filter(
    (b) => isLocalBoard(b) && (!cityFilter || b.city === cityFilter)
  );
  const sorted = [...filtered].sort((a, b) => {
    const ia = CITY_ORDER.indexOf(a.city);
    const ib = CITY_ORDER.indexOf(b.city);
    const orderA = ia === -1 ? 999 : ia;
    const orderB = ib === -1 ? 999 : ib;
    if (orderA !== orderB) return orderA - orderB;
    if (a.city !== b.city) return String(a.city || "").localeCompare(String(b.city || ""));
    return String(a.id).localeCompare(String(b.id));
  });

  const rows = sorted
    .map((b) => {
      const purgeCell = b.autoPurged
        ? `<span class="rule-badge rule-badge-warn">定期清文</span>`
        : `<span class="rule-badge rule-badge-ok">一般保留</span>`;
      const pinnedCell = b.hasPinnedThread ? "有置底交易／贈物串" : "以獨立文章為主";
      return (
        `<tr>` +
        `<td>${escapeHtml(b.city)}</td>` +
        `<td><code>${escapeHtml(b.id)}</code>（${escapeHtml(formatPlaceText(b.short))}）</td>` +
        `<td>${escapeHtml(formatPlaceText(b.district))}</td>` +
        `<td>${escapeHtml(b.tradeDays || "依板規")}</td>` +
        `<td>${purgeCell}</td>` +
        `<td>${pinnedCell}</td>` +
        `</tr>`
      );
    })
    .join("\n");

  return (
    `<table class="board-rules-table">` +
    `<thead><tr><th scope="col">縣市</th><th scope="col">PTT 看板</th><th scope="col">涵蓋生活圈</th><th scope="col">交易日規範</th><th scope="col">清文習慣</th><th scope="col">置底集中串</th></tr></thead>` +
    `<tbody>\n${rows}\n</tbody>` +
    `</table>`
  );
}

export function renderMarketSearchHtml(placeholder: string, ariaLabel: string): string {
  return `      <div class="sr-topbar-search">
        <div class="search-box">
          <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7"></circle>
            <line x1="20" y1="20" x2="16.65" y2="16.65"></line>
          </svg>
          <input
            type="search"
            id="search-input"
            placeholder="${escapeHtml(placeholder)}"
            autocomplete="off"
            aria-label="${escapeHtml(ariaLabel)}"
          />
          <kbd class="search-kbd" aria-hidden="true">/</kbd>
        </div>
      </div>`;
}

export interface MarketFilterBarOptions {
  scope: MarketScope;
  defaultCity?: string;
  defaultCategory?: string;
  totalCount: number;
}

export function renderMarketFilterBar(opts: MarketFilterBarOptions): string {
  const defaultCity = opts.defaultCity || "all";
  const hasDefaultCity = defaultCity !== "all";
  const defaultCategory = opts.defaultCategory || "全部";
  const hasDefaultCategory = defaultCategory !== "全部";
  const cityLabel = hasDefaultCity
    ? `📍 ${CITY_SHORT[defaultCity] || defaultCity}`
    : "📍 全部地區";
  const shipLabel = hasDefaultCity ? "📦 含可寄送" : "📦 可寄送";
  const onlineBase =
    opts.scope === "give" ? "線上轉贈" : opts.scope === "swap" ? "線上交換" : "線上票券";
  const onlineLabel = hasDefaultCity ? `🎟️ 含${onlineBase}` : `🎟️ ${onlineBase}`;
  const catLabel = hasDefaultCategory ? `分類：${defaultCategory}` : "分類：全部";

  return `  <section class="market-filter-bar" id="market-filter-bar" aria-label="篩選條件">
    <div class="sr-container filter-bar-inner">
      <div class="filter-bar-scroll-wrap" id="filter-bar-scroll-wrap">
        <div class="filter-bar-scroll" id="filter-bar-scroll">
        <button
          type="button"
          id="location-filter-btn"
          class="filter-pill-btn ${hasDefaultCity ? "is-active" : ""}"
          aria-haspopup="dialog"
          aria-expanded="false"
          aria-controls="location-panel"
        >
          <span id="location-filter-label">${escapeHtml(cityLabel)}</span>
          <span class="filter-pill-caret" aria-hidden="true">▾</span>
        </button>

        <button
          type="button"
          id="category-filter-btn"
          class="filter-pill-btn ${hasDefaultCategory ? "is-active" : ""}"
          aria-haspopup="dialog"
          aria-expanded="false"
          aria-controls="category-panel"
        >
          <span id="category-filter-label">${escapeHtml(catLabel)}</span>
          <span class="filter-pill-caret" aria-hidden="true">▾</span>
        </button>

        <button
          type="button"
          id="shipping-filter-btn"
          class="filter-pill-btn"
          aria-pressed="false"
        >${escapeHtml(shipLabel)}</button>${
          opts.scope === "trade"
            ? ""
            : `

        <button
          type="button"
          id="online-filter-btn"
          class="filter-pill-btn"
          aria-pressed="false"
        >${escapeHtml(onlineLabel)}</button>`
        }

        <button
          type="button"
          id="more-filter-btn"
          class="filter-pill-btn"
          aria-haspopup="dialog"
          aria-expanded="false"
          aria-controls="more-panel"
        >
          <span>篩選</span>
          <span id="more-filter-badge" class="filter-pill-badge num hidden">0</span>
          <span class="filter-pill-caret" aria-hidden="true">▾</span>
        </button>
        </div>
      </div>
      <button type="button" id="reset-filters-btn" class="filter-reset-btn hidden">重設</button>
    </div>
    <div class="sr-container mobile-filter-bar-wrap" id="mobile-filter-bar-wrap">
      <button
        type="button"
        id="mobile-filter-open-btn"
        class="mobile-filter-open-btn"
        aria-haspopup="dialog"
        aria-expanded="false"
        aria-controls="mobile-filter-drawer"
      >
        <span class="mobile-filter-open-label">篩選條件</span>
        <span class="mobile-filter-open-meta mono">
          <span id="mobile-filter-badge" class="filter-pill-badge num hidden">0</span>
          <span class="mobile-filter-caret" aria-hidden="true">▾</span>
        </span>
      </button>
      <div id="mobile-filter-summary" class="mobile-filter-summary hidden" aria-live="polite">
        <button
          type="button"
          id="mobile-filter-summary-text"
          class="mobile-summary-text"
          title="點擊調整篩選條件"
        ></button>
        <button type="button" id="mobile-filter-reset-btn" class="mobile-summary-reset">重設</button>
      </div>
    </div>
  </section>`;
}

function renderSsrRegionRowsHtml(
  scope: MarketScope,
  defaultCity: string,
  payload?: MarketPayload,
  defaultCategory = "全部"
): string {
  const scopePredicate =
    scope === "give"
      ? (it: MarketItem) => it.intent === "free"
      : scope === "swap"
      ? (it: MarketItem) => it.intent === "swap"
      : (it: MarketItem) => it.intent === "sell" && it.category !== "票券/點數";
  const activeItems = payload
    ? getActiveMarketItems(
        payload.ITEMS || [],
        (it) =>
          scopePredicate(it) &&
          (!defaultCategory || defaultCategory === "全部" || it.category === defaultCategory)
      )
    : [];
  const cityCounts: Record<string, number> = {};
  const regionCounts: Record<string, number> = {};

  for (const it of activeItems) {
    const itemCities = Array.isArray(it.cities) ? it.cities : [];
    const seenCities = new Set<string>();
    const seenRegions = new Set<string>();
    for (const c of itemCities) {
      if (!c || c === "全國" || seenCities.has(c)) continue;
      seenCities.add(c);
      cityCounts[c] = (cityCounts[c] || 0) + 1;
      const meta = CITY_META_BY_CITY[c];
      if (meta && !seenRegions.has(meta.regionId)) {
        seenRegions.add(meta.regionId);
        regionCounts[meta.regionId] = (regionCounts[meta.regionId] || 0) + 1;
      }
    }
  }

  return REGION_GROUPS.map((group) => {
    const regionCnt = regionCounts[group.id] || 0;
    const allSelected = group.cities.every((c) => c === defaultCity);
    const chipsHtml = group.cities
      .map((city) => {
        const short = CITY_SHORT[city] || city;
        const cnt = cityCounts[city] || 0;
        const isSelected = defaultCity === city;
        const zeroCls = cnt === 0 ? "is-zero" : "";
        const selCls = isSelected ? "is-selected" : "";
        return (
          `<div class="city-split-chip ${selCls} ${zeroCls}" data-city="${escapeHtml(city)}">` +
          `<button type="button" class="city-chip-main" data-city-toggle="${escapeHtml(city)}" aria-pressed="${
            isSelected ? "true" : "false"
          }">` +
          `${isSelected ? '<span class="city-check-mark" aria-hidden="true">✓</span>' : ""}` +
          `<span>${escapeHtml(short)}</span>` +
          `<span class="city-chip-count num">${cnt}</span>` +
          `</button>` +
          `<button type="button" class="city-chip-expand" data-city-expand="${escapeHtml(
            city
          )}" aria-expanded="false" aria-label="展開${escapeHtml(short)}行政區">+</button>` +
          `</div>`
        );
      })
      .join("");

    return (
      `<div class="loc-region-block" data-region-id="${escapeHtml(group.id)}">` +
      `<div class="loc-region-row">` +
      `<label class="loc-region-label">` +
      `<input type="checkbox" class="loc-region-checkbox" data-region-id="${escapeHtml(group.id)}"${
        allSelected ? " checked" : ""
      } />` +
      `<span class="loc-region-name">${escapeHtml(group.label)}</span>` +
      `<span class="loc-region-count num">(${regionCnt})</span>` +
      `</label>` +
      `<div class="loc-city-chips">${chipsHtml}</div>` +
      `</div>` +
      `</div>`
    );
  }).join("\n        ");
}

export function renderMarketFilterPanels(
  scope: MarketScope,
  defaultCity = "all",
  payload?: MarketPayload,
  initialMatchCount = 0,
  defaultCategory = "全部"
): string {
  const isTrade = scope === "trade";
  const onlineLabel =
    scope === "give"
      ? "同時顯示線上轉贈"
      : scope === "swap"
      ? "同時顯示線上交換"
      : "同時顯示線上票券";
  const activeLabel =
    scope === "give" ? "隱藏已贈出" : scope === "swap" ? "隱藏已換出" : "隱藏已售出";
  const activeTitle =
    scope === "give"
      ? "隱藏標題已標記「已贈出」「結束」的物件"
      : scope === "swap"
      ? "隱藏標題已標記「已換出」「結束」的物件"
      : "隱藏標題已標記「已售出」「結束」的物件";
  const regionRowsHtml = renderSsrRegionRowsHtml(scope, defaultCity, payload, defaultCategory);

  return `  <div id="filter-sheet-backdrop" class="filter-sheet-backdrop hidden" aria-hidden="true"></div>

  <div id="location-panel" class="filter-popover loc-panel hidden" role="dialog" aria-modal="false" aria-label="選擇面交地區">
    <div class="sheet-grabber" aria-hidden="true"></div>
    <div class="loc-panel-head">
      <div class="loc-panel-title">選擇面交地區</div>
      <div class="loc-panel-head-actions">
        <button type="button" id="loc-panel-all-btn" class="loc-all-reset-btn">全部地區</button>
        <button type="button" id="loc-panel-close-btn" class="sheet-close-btn" aria-label="關閉地區面板">✕</button>
      </div>
    </div>
    <div id="loc-panel-body" class="loc-panel-body">
      ${regionRowsHtml}
    </div>
    <div class="loc-panel-foot">
      <div id="loc-delivery-toggles" class="loc-foot-toggles">
        <label class="loc-foot-check">
          <input type="checkbox" id="loc-foot-shipping" />
          <span>同時顯示全台可寄送</span>
        </label>${
          isTrade
            ? ""
            : `
        <label class="loc-foot-check">
          <input type="checkbox" id="loc-foot-online" />
          <span>${onlineLabel}</span>
        </label>`
        }
      </div>
      <div class="loc-foot-actions">
        <button type="button" id="loc-panel-clear-btn" class="loc-clear-btn">清除</button>
        <button type="button" id="loc-panel-apply-btn" class="loc-apply-btn">套用（共 <span id="loc-panel-match-count" class="num">${initialMatchCount}</span> 筆）</button>
      </div>
    </div>
  </div>

  <div id="category-panel" class="filter-popover cat-panel hidden" role="dialog" aria-modal="false" aria-label="選擇物品分類">
    <div class="sheet-grabber" aria-hidden="true"></div>
    <div class="loc-panel-head">
      <div class="loc-panel-title">物品分類</div>
      <div class="loc-panel-head-actions">
        <button type="button" id="cat-panel-close-btn" class="sheet-close-btn" aria-label="關閉分類面板">✕</button>
      </div>
    </div>
    <div id="category-pills" class="cat-panel-grid" role="tablist" aria-label="物品分類"></div>
    <div class="sheet-only-foot">
      <button type="button" id="cat-panel-apply-btn" class="loc-apply-btn">完成</button>
    </div>
  </div>

  <div id="more-panel" class="filter-popover more-panel hidden" role="dialog" aria-modal="false" aria-label="進階篩選條件">
    <div class="sheet-grabber" aria-hidden="true"></div>
    <div class="loc-panel-head">
      <div class="loc-panel-title">進階篩選</div>
      <div class="loc-panel-head-actions">
        <button type="button" id="more-panel-close-btn" class="sheet-close-btn" aria-label="關閉進階篩選">✕</button>
      </div>
    </div>
    <div id="more-panel-body" class="more-panel-body">
      <div class="more-panel-section">
        <div class="more-panel-label">資料來源</div>
        <div class="source-switcher segmented-control" id="source-switcher" role="group" aria-label="資料來源">
          <button type="button" class="seg-btn active" data-source="all" aria-pressed="true">全部來源</button>
          <button type="button" class="seg-btn" data-source="article" aria-pressed="false">獨立文章</button>
          <button type="button" class="seg-btn" data-source="pinned_push" aria-pressed="false">置底集中串</button>
        </div>
      </div>
      <div class="more-panel-section">
        <label class="swiss-toggle-row" title="${activeTitle}">
          <span class="swiss-toggle-copy">
            <span class="swiss-toggle-title">${activeLabel}</span>
            <span class="swiss-toggle-desc">過濾標題已標記「已售出／已贈出／已換出」的物件</span>
          </span>
          <span class="swiss-toggle-switch">
            <input type="checkbox" id="filter-active-only" checked />
            <span class="swiss-toggle-track" aria-hidden="true"></span>
          </span>
        </label>
        <label class="swiss-toggle-row" title="同一賣家多筆物件先收合成最新 1 筆代表卡，搜尋或依價格排序時自動展開">
          <span class="swiss-toggle-copy">
            <span class="swiss-toggle-title">同賣家依 ID 摺疊顯示</span>
            <span class="swiss-toggle-desc">同賣家先顯示最新 1 件避免洗版；搜尋或依價格排序時會自動展開</span>
          </span>
          <span class="swiss-toggle-switch">
            <input type="checkbox" id="filter-collapse-author" checked />
            <span class="swiss-toggle-track" aria-hidden="true"></span>
          </span>
        </label>
      </div>
      <div class="more-panel-section blocked-authors-section">
        <div class="blocked-section-head">
          <span class="more-panel-label">封鎖特定賣家 ID（跨專區共用）</span>
          <div class="blocked-head-meta">
            <span id="blocked-authors-count" class="muted-small num">0 / 300</span>
            <button type="button" id="blocked-authors-clear-btn" class="loc-drawer-action hidden">清空名單</button>
          </div>
        </div>
        <div class="blocked-author-form">
          <input type="text" id="blocked-author-input" class="blocked-author-input" placeholder="輸入 PTT ID（逗號或空白可多筆）" autocomplete="off" aria-label="輸入要封鎖的 PTT 賣家 ID" />
          <button type="button" id="blocked-author-add-btn" class="blocked-add-btn">新增</button>
        </div>
        <div id="blocked-authors-list" class="blocked-authors-list" aria-live="polite"></div>
        <p class="blocked-section-tip">提示：點擊工具列「重設」不會清空封鎖名單與收藏。</p>
      </div>
    </div>
    <div class="sheet-only-foot">
      <button type="button" id="more-panel-reset-btn" class="loc-clear-btn">恢復預設</button>
      <button type="button" id="more-panel-apply-btn" class="loc-apply-btn">套用</button>
    </div>
  </div>

  <div id="mobile-filter-drawer" class="mobile-filter-drawer hidden" role="dialog" aria-modal="false" aria-label="篩選條件">
    <div class="sheet-grabber" aria-hidden="true"></div>
    <div class="loc-panel-head">
      <div class="loc-panel-title">篩選條件</div>
      <div class="loc-panel-head-actions">
        <button type="button" id="mobile-drawer-close-btn" class="sheet-close-btn" aria-label="關閉篩選條件">✕</button>
      </div>
    </div>
    <div class="mobile-drawer-scroll">
${
  isTrade
    ? `      <section class="mobile-drawer-section">
        <div class="mobile-drawer-section-head">
          <span class="mobile-drawer-section-title">排序方式</span>
        </div>
        <div id="mobile-slot-sort" class="mobile-drawer-slot"></div>
      </section>\n`
    : ""
}      <section class="mobile-drawer-section">
        <div class="mobile-drawer-section-head">
          <span class="mobile-drawer-section-title">寄送與線上條件</span>
        </div>
        <div id="mobile-slot-delivery" class="mobile-drawer-slot"></div>
      </section>
      <section class="mobile-drawer-section">
        <div class="mobile-drawer-section-head">
          <span class="mobile-drawer-section-title">面交地區</span>
          <button type="button" id="mobile-loc-all-btn" class="loc-all-reset-btn">全部地區</button>
        </div>
        <div id="mobile-slot-location" class="mobile-drawer-slot"></div>
      </section>
      <section class="mobile-drawer-section">
        <div class="mobile-drawer-section-head">
          <span class="mobile-drawer-section-title">物品分類</span>
        </div>
        <div id="mobile-slot-category" class="mobile-drawer-slot"></div>
      </section>
      <section class="mobile-drawer-section">
        <div class="mobile-drawer-section-head">
          <span class="mobile-drawer-section-title">進階篩選</span>
        </div>
        <div id="mobile-slot-more" class="mobile-drawer-slot"></div>
      </section>
    </div>
    <div class="mobile-drawer-foot">
      <button type="button" id="mobile-drawer-reset-btn" class="loc-clear-btn">重設全部</button>
      <button type="button" id="mobile-drawer-apply-btn" class="loc-apply-btn">查看結果（<span id="mobile-drawer-match-count" class="num">${initialMatchCount}</span> 筆）</button>
    </div>
  </div>`;
}

export function renderActiveCityLinksHtml(
  scope: MarketScope,
  activeCities: Set<string>
): string {
  return CITY_META.filter((c) => activeCities.has(c.city))
    .map((c) => {
      const label =
        scope === "give"
          ? `${c.city}免費贈送`
          : scope === "swap"
          ? `${c.city}以物易物`
          : `${c.city}二手交易`;
      return `<a href="/ptt/${scope}/${c.slug}/">${escapeHtml(label)}</a>`;
    })
    .join("\n          ");
}

export function renderMarketModalAndToast(): string {
  return `  <div id="detail-modal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="modal-title">
    <div class="modal-dialog">
      <div class="modal-header">
        <div class="modal-title-wrap">
          <div class="modal-eyebrow" id="modal-eyebrow">物件詳情</div>
          <div class="modal-title" id="modal-title"></div>
        </div>
        <button type="button" id="modal-close" class="icon-btn modal-close-btn" aria-label="關閉視窗">✕</button>
      </div>
      <div class="modal-body" id="modal-body"></div>
    </div>
  </div>

  <div id="image-lightbox" class="lightbox-backdrop hidden" role="dialog" aria-modal="true" aria-label="商品圖片檢視" tabindex="-1">
    <div class="lightbox-topbar">
      <span id="lightbox-counter" class="lightbox-counter num" aria-live="polite">1 / 1</span>
      <div class="lightbox-topbar-actions">
        <a id="lightbox-origin-link" class="lightbox-action-btn" href="#" target="_blank" rel="nofollow noopener noreferrer">開啟原圖 ↗</a>
        <button type="button" id="lightbox-close" class="lightbox-close-btn" aria-label="關閉圖片檢視">✕</button>
      </div>
    </div>
    <div class="lightbox-stage" id="lightbox-stage">
      <div class="lightbox-media-wrap" id="lightbox-media-wrap">
        <div id="lightbox-loading" class="lightbox-loading hidden" role="status" aria-label="圖片載入中">
          <span class="lightbox-spinner" aria-hidden="true"></span>
        </div>
        <div id="lightbox-error" class="lightbox-error hidden">
          <span>圖片無法直接載入</span>
          <a id="lightbox-error-link" class="lightbox-error-link" href="#" target="_blank" rel="nofollow noopener noreferrer">點此開啟原圖 ↗</a>
        </div>
        <img id="lightbox-img" class="lightbox-img" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt="" draggable="false" referrerpolicy="no-referrer" />
      </div>
    </div>
    <div class="lightbox-nav-layer">
      <button type="button" id="lightbox-prev" class="lightbox-nav-btn lightbox-prev" aria-label="上一張圖片">‹</button>
      <button type="button" id="lightbox-next" class="lightbox-nav-btn lightbox-next" aria-label="下一張圖片">›</button>
    </div>
    <div id="lightbox-thumbs" class="lightbox-thumbs" role="tablist" aria-label="商品圖片縮圖列表"></div>
  </div>

  <div id="favorites-drawer" class="fav-drawer-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="fav-drawer-title">
    <div class="fav-drawer-panel">
      <div class="fav-drawer-head">
        <div class="fav-drawer-head-copy">
          <div class="fav-drawer-title-row">
            <span id="fav-drawer-title" class="fav-drawer-title">⭐ 收藏清單</span>
            <span id="fav-drawer-count" class="fav-drawer-count-badge num">0</span>
          </div>
          <p class="fav-drawer-sub">以快照保存在本機，物件下架後仍保留原文連結</p>
        </div>
        <button type="button" id="favorites-drawer-close" class="icon-btn fav-drawer-close-btn" aria-label="關閉收藏清單">✕</button>
      </div>
      <div class="fav-drawer-tabs-wrap">
        <div id="fav-drawer-tabs" class="fav-scope-tabs" role="tablist" aria-label="收藏專區篩選"></div>
      </div>
      <div class="fav-drawer-status-bar">
        <span id="fav-drawer-summary" class="fav-drawer-summary"></span>
        <button type="button" id="fav-drawer-clear-offline" class="fav-clear-offline-link hidden">清除已下架</button>
      </div>
      <div id="favorites-drawer-body" class="fav-drawer-body"></div>
    </div>
  </div>

  <div id="toast" class="toast hidden" role="status" aria-live="polite"></div>`;
}

export function renderMarketSubpage(
  cfg: MarketSeoPageConfig,
  payload: MarketPayload
): string {
  const isTrade = cfg.scope === "trade";
  const activeItems = getActiveMarketItems(payload.ITEMS || [], cfg.filter);
  const collapsedEntries = collapseMarketItemsByAuthor(activeItems);
  const localBoards = (payload.BOARDS || []).filter(isLocalBoard);
  const hasGiveBoard = (payload.BOARDS || []).some((b) => b.id === "give");
  const activeCities = getActiveCitiesFromBoards(payload.BOARDS || []);
  const isUnenabledCity = Boolean(cfg.defaultCity && !activeCities.has(cfg.defaultCity));
  const syncShort = extractMarketSyncShort(payload);
  const syncDisplay = formatMarketSyncDisplay(payload);
  const canonicalUrl = `${SITE_ORIGIN}/ptt/${cfg.slug}/`;
  const unitLabel =
    cfg.scope === "give" ? "件待贈出" : cfg.scope === "swap" ? "件交換中" : "件販售中";
  const metaDesc = `截至 ${syncShort}，彙整 PTT「${cfg.shortName}」共 ${activeItems.length} 件活躍物件。${cfg.metaSummary}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_ORIGIN}/#organization`,
        name: "TW Data Radar 台灣資料雷達",
        url: `${SITE_ORIGIN}/`,
        email: "twdataradar@gmail.com",
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "PTT 跨板資訊整合", item: `${SITE_ORIGIN}/ptt/` },
          { "@type": "ListItem", position: 2, name: cfg.parentName, item: `${SITE_ORIGIN}${cfg.parentPath}` },
          { "@type": "ListItem", position: 3, name: cfg.shortName, item: canonicalUrl },
        ],
      },
    ],
  };

  const subheaderRightHtml = `      <div class="sr-subheader-right">
        <div class="sr-live-meta mono">
          <span class="sr-live-dot" aria-hidden="true"></span>
          <span><strong class="num" id="header-active-count">${activeItems.length}</strong> ${unitLabel}</span>
          <span class="status-sep" aria-hidden="true">·</span>
          <span class="status-sync" id="header-sync-time">${escapeHtml(syncDisplay)}</span>
        </div>
      </div>`;

  const cardsHtml =
    collapsedEntries.length > 0
      ? collapsedEntries
          .slice(0, 24)
          .map(({ item, otherCount, groupScopeLabel }, idx) =>
            renderStaticItemCard(item, payload.POSTS || {}, idx, otherCount, groupScopeLabel)
          )
          .join("\n")
      : `<div class="empty-state"><strong>${
          isUnenabledCity
            ? `「${escapeHtml(cfg.shortName)}」地方板即將開放收錄`
            : `目前暫無符合「${escapeHtml(cfg.shortName)}」的活躍物件`
        }</strong><p>系統每 30 分鐘自動同步已啟用之 PTT 地方板（目前共 ${localBoards.length} 板${
          cfg.scope === "give" && hasGiveBoard ? "及 give 贈送板" : ""
        }），您也可調整上方「地區」篩選或開啟「可寄送／線上」瀏覽跨縣市物件。</p></div>`;

  const showCityRules =
    Boolean(cfg.includeCityRules && cfg.defaultCity && activeCities.has(cfg.defaultCity));
  const cityRulesBlock = showCityRules
    ? `<details id="board-rules" class="seo-details">
        <summary class="seo-details-summary">
          <h3>${escapeHtml(cfg.defaultCity)}地方板交易日與清文規則</h3>
          <span class="seo-details-toggle mono"><span class="label-closed">展開 ▼</span><span class="label-open">收合 ▲</span></span>
        </summary>
        <div class="seo-details-body">
          <div class="rules-table-wrap">${renderBoardRulesTable(payload.BOARDS, cfg.defaultCity)}</div>
        </div>
      </details>`
    : "";

  const siblingLinks = MARKET_SEO_PAGES.filter(
    (p) =>
      p.scope === cfg.scope &&
      p.slug !== cfg.slug &&
      (!p.defaultCity || activeCities.has(p.defaultCity))
  )
    .map((p) => `<a href="/ptt/${p.slug}/">${escapeHtml(p.shortName)}</a>`)
    .join("\n        ");

  const crossScopeLinks =
    cfg.scope === "swap"
      ? `<a href="/ptt/trade/">看全部二手交易列表 →</a>\n          <a href="/ptt/give/">看全部免費贈送 →</a>`
      : cfg.scope === "give"
      ? `<a href="/ptt/trade/">看全部二手交易列表 →</a>\n          <a href="/ptt/swap/">看全部以物易物 →</a>`
      : `<a href="/ptt/swap/">看全部以物易物 →</a>\n          <a href="/ptt/give/">看全部免費贈送 →</a>`;

  const filterBarHtml = renderMarketFilterBar({
    scope: cfg.scope,
    defaultCity: cfg.defaultCity || "all",
    defaultCategory: cfg.defaultCategory || "全部",
    totalCount: activeItems.length,
  });

  const mainHtml = `${filterBarHtml}

  <main class="sr-container market-workspace">
    <div class="market-main-area">
      <section class="toolbar-wrap" aria-label="顯示筆數與檢視模式">
${renderMarketToolbarLeftHtml(activeItems.length, collapsedEntries)}
        <div class="toolbar-right">
${isTrade ? `${renderSortSelectHtml()}\n` : ""}${renderPerPageSelectHtml()}
          <div class="segmented-control view-switcher" role="group" aria-label="檢視模式">
            <button type="button" class="seg-btn active" data-view="card" title="圖文卡片模式" aria-pressed="true">卡片</button>
            <button type="button" class="seg-btn" data-view="list" title="緊湊列表模式" aria-pressed="false">列表</button>
          </div>
        </div>
      </section>

      <section aria-label="${escapeHtml(cfg.shortName)}即時清單">
        <h2 class="sr-only">${escapeHtml(cfg.shortName)}最新物件清單</h2>
        <div id="items-container" class="items-container view-card">
${cardsHtml}
        </div>
${renderPaginationBarHtml()}
      </section>
    </div>
  </main>

  <section class="seo-bottom-band" aria-label="${escapeHtml(cfg.shortName)}說明與導覽">
    <div class="sr-container seo-guide-section">
      <details class="seo-details">
        <summary class="seo-details-summary">
          <h2>關於 PTT「${escapeHtml(cfg.shortName)}」資料彙整</h2>
          <span class="seo-details-toggle mono"><span class="label-closed">展開 ▼</span><span class="label-open">收合 ▲</span></span>
        </summary>
        <div class="seo-details-body">
          <p>${escapeHtml(cfg.intro)}</p>
        </div>
      </details>
      ${cityRulesBlock}
      <div class="seo-links-block">
        <h3>瀏覽其他 PTT 地方板分類與縣市專頁</h3>
        <div class="seo-chip-links">
          ${siblingLinks}
          <a href="${cfg.parentPath}">返回完整${escapeHtml(cfg.parentName)} →</a>
          ${crossScopeLinks}
        </div>
      </div>
    </div>
  </section>`;

  const pageCfgObj: Record<string, unknown> = {
    scope: cfg.scope,
    dataPath:
      cfg.scope === "give"
        ? "/ptt/data/give.json"
        : cfg.scope === "swap"
        ? "/ptt/data/swap.json"
        : "/ptt/data/trade.json",
    regionGroups: buildClientRegionGroups(),
  };
  if (cfg.defaultCity) pageCfgObj.defaultCity = cfg.defaultCity;
  if (cfg.defaultCategory) pageCfgObj.defaultCategory = cfg.defaultCategory;

  const scriptsHtml = `  <script>window.PTT_MARKET_PAGE = ${JSON.stringify(pageCfgObj).replace(/<\//g, "<\\/")};</script>
  <script src="/ptt/market/market.js?v=${ASSET_VER}"></script>`;

  const searchPlaceholder =
    cfg.scope === "give"
      ? "搜尋贈物、車站或作者..."
      : cfg.scope === "swap"
      ? "搜尋換物、想換品項或車站..."
      : "搜尋商品、車站或賣家...";
  const searchAriaLabel =
    cfg.scope === "give"
      ? "搜尋贈物、車站或作者"
      : cfg.scope === "swap"
      ? "搜尋換物、想換品項或車站"
      : "搜尋商品、車站或賣家";

  return renderPttLayout({
    title: cfg.title,
    description: metaDesc,
    canonicalUrl,
    // Empty pages stay out of the index (and sitemap) until data returns.
    robots:
      isUnenabledCity || activeItems.length === 0 ? "noindex, follow" : undefined,
    jsonLd,
    activeNav: cfg.scope,
    extraStyles: ["/ptt/market/market.css"],
    topbarSearchHtml: renderMarketSearchHtml(searchPlaceholder, searchAriaLabel),
    topbarRightHtml: `<a href="${cfg.parentPath}" class="sr-topbar-link mono">← ${escapeHtml(
      cfg.parentName
    )}</a>`,
    showFavoritesBtn: true,
    breadcrumbs: [
      { name: "PTT 跨板資訊整合", href: "/ptt/" },
      { name: cfg.parentName, href: cfg.parentPath },
      { name: cfg.shortName },
    ],
    h1: cfg.h1,
    pageDesc: cfg.intro,
    subheaderRightHtml,
    mainHtml,
    footerLeftHtml: `        <strong>© 2026 TW Data Radar</strong>
        <span aria-hidden="true">·</span>
        <span>自動彙整全台 ${localBoards.length || 45} 個地方板${
          cfg.scope === "give" && hasGiveBoard ? "、PTT give 贈送板" : ""
        }及置底集中串，隱藏電話與 LINE ID，請點原文站內信聯繫。</span>`,
    footerRightHtml: `        ${showCityRules ? `<a href="#board-rules">地方板規則</a>\n        ` : ""}<a href="${cfg.parentPath}">${escapeHtml(cfg.parentName)}</a>
        <a href="/">TW Data Radar 總入口</a>
        <a href="/about/">關於本站</a>
        <a href="/privacy/">隱私權政策</a>`,
    modalsHtml: `${renderMarketFilterPanels(
      cfg.scope,
      cfg.defaultCity || "all",
      payload,
      activeItems.length,
      cfg.defaultCategory || "全部"
    )}\n${renderMarketModalAndToast()}`,
    scriptsHtml,
    includeSharedThemeJs: false,
  });
}
