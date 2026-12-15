import { BriefcaseBusiness, CloudSun, Coffee, Hand, Hotel, MapPin, PhoneCall, Plane, ShoppingBag, Stethoscope, Ticket, Utensils, type LucideIcon } from "lucide-react";

type Pair = [en: string, zh: string];
export type Role = "A" | "B";
function scene(id: string, titleZh: string, titleEn: string, icon: LucideIcon, level: string, lines: Pair[], phrases: Pair[]) {
  return {
    id, titleZh, titleEn, icon, level,
    lines: lines.map(([en, zh], index) => ({ speaker: (index % 2 ? "B" : "A") as Role, en, zh })),
    keyPhrases: phrases.map(([en, zh]) => ({ en, zh })),
  };
}

export const scenes = [
  scene("greetings", "打招呼寒暄", "Catching up", Hand, "A1", [
    ["Hey, Mia! I haven't seen you in ages.", "嗨，米娅！好久不见。"],
    ["Sam! How've you been?", "萨姆！最近怎么样？"],
    ["Pretty good. I've just moved into the neighborhood.", "挺好的。我刚搬到这附近。"],
    ["No way! Which street are you on?", "真的呀！你住哪条街？"],
    ["King Street, just across from the library.", "国王街，就在图书馆对面。"],
    ["That's around the corner from me!", "拐个弯就到我家了！"],
    ["We should grab coffee sometime.", "哪天一起喝杯咖啡吧。"],
    ["I'd love to. I'll text you this weekend.", "好呀。周末我给你发消息。"],
  ], [["I haven't seen you in ages.", "好久不见。"], ["How've you been?", "最近怎么样？"], ["just across from", "就在……对面"]]),

  scene("cafe", "咖啡店点单", "At a café", Coffee, "A1", [
    ["Hi! What can I get you?", "你好！想喝点什么？"],
    ["Could I get an iced latte, please?", "麻烦给我一杯冰拿铁。"],
    ["Sure. What size would you like?", "好的。您要多大杯？"],
    ["A medium, with oat milk if you have it.", "中杯，如果有燕麦奶的话，帮我换成燕麦奶。"],
    ["We do. That'll be fifty cents extra.", "有的。需要另加五十美分。"],
    ["That's fine. Could you go easy on the ice?", "没问题。能少放点冰吗？"],
    ["Of course. Is that for here or to go?", "当然。在这儿喝还是带走？"],
    ["To go, please. Can I pay by card?", "带走，谢谢。可以刷卡吗？"],
    ["Absolutely. Just tap your card here.", "可以。在这里感应一下就好。"],
    ["Great, thanks!", "好，谢谢！"],
  ], [["Could I get an iced latte?", "可以给我一杯冰拿铁吗？"], ["Go easy on the ice.", "少放点冰。"], ["For here or to go?", "在这里喝还是带走？"]]),

  scene("directions", "问路", "Asking for directions", MapPin, "A2", [
    ["Excuse me, am I heading the right way for the museum?", "打扰一下，去博物馆是往这边走吗？"],
    ["Which one? The art museum or the science museum?", "哪一个？美术馆还是科学博物馆？"],
    ["The science museum. My phone's just died.", "科学博物馆。我的手机刚没电了。"],
    ["You're close. Keep going until you get to the lights.", "已经很近了。一直走到红绿灯那里。"],
    ["And then I turn left?", "然后左转吗？"],
    ["Right, actually. You'll see a bridge up ahead.", "应该右转。你会看到前面有座桥。"],
    ["Do I need to cross it?", "我需要过桥吗？"],
    ["No, the entrance is on your left, just before the bridge.", "不用，入口在你的左手边，就在桥前。"],
    ["Got it. Thanks for your help!", "明白了，谢谢你！"],
    ["You're welcome. Enjoy the museum!", "不客气。祝你参观愉快！"],
  ], [["Am I heading the right way?", "我走的方向对吗？"], ["Keep going.", "一直往前走。"], ["just before the bridge", "就在桥前"]]),

  scene("shopping", "购物退换", "Making an exchange", ShoppingBag, "A2", [
    ["Hi, I'd like to exchange this jacket.", "你好，我想换一下这件夹克。"],
    ["Of course. Is there anything wrong with it?", "当然可以。衣服有什么问题吗？"],
    ["The sleeves are a bit short. Do you have a larger size?", "袖子有点短。有大一号的吗？"],
    ["Let me check. We're out of blue, but we have it in black.", "我查一下。蓝色没货了，黑色还有。"],
    ["Could I try the black one on?", "我能试试黑色的吗？"],
    ["Sure. The fitting rooms are over there.", "可以，试衣间在那边。"],
    ["This fits much better. Do I need to pay the difference?", "这件合身多了。需要补差价吗？"],
    ["No, they're the same price. Do you have your receipt?", "不用，两件价格相同。您带小票了吗？"],
    ["Yes, here it is.", "带了，在这儿。"],
    ["Perfect. I'll put that through for you now.", "好的，我现在就给您办理。"],
  ], [["I'd like to exchange this.", "我想换一下这个。"], ["We're out of blue.", "蓝色没货了。"], ["pay the difference", "补差价"]]),

  scene("hotel", "酒店入住", "Checking in", Hotel, "A2", [
    ["Good evening. I've got a reservation under Lee.", "晚上好。我订了房，姓李。"],
    ["Welcome! Could I see your ID, please?", "欢迎光临！可以看一下您的证件吗？"],
    ["Here you go. Is my room ready?", "给您。我的房间准备好了吗？"],
    ["It is. A double room for three nights, right?", "准备好了。一间大床房，住三晚，对吗？"],
    ["That's right. Is breakfast included?", "对。房费含早餐吗？"],
    ["Yes, we serve it from seven to ten on the ground floor.", "含的，早上七点到十点在一楼供应。"],
    ["Great. Could I get a room away from the elevator?", "太好了。能安排一间离电梯远点的房吗？"],
    ["Certainly. Room 408 is at the end of the hall.", "当然。408 房在走廊尽头。"],
    ["That sounds perfect. What time is checkout?", "那太合适了。几点退房？"],
    ["By eleven. Here are your keys.", "十一点之前。这是您的房卡。"],
  ], [["a reservation under Lee", "以李的名字预订"], ["Is breakfast included?", "含早餐吗？"], ["at the end of the hall", "在走廊尽头"]]),

  scene("doctor", "看医生", "At the doctor's", Stethoscope, "A2", [
    ["Hi, I'm Dr. Chen. What brings you in today?", "你好，我是陈医生。今天哪里不舒服？"],
    ["I've had a sore throat for a few days.", "我嗓子疼了好几天了。"],
    ["When did you first notice it?", "你最早是什么时候感觉到的？"],
    ["On Monday morning. It's worse when I swallow.", "周一早上。吞咽时更疼。"],
    ["Have you had a fever or a cough?", "发过烧或咳嗽吗？"],
    ["No fever, but I've been coughing at night.", "没发烧，但晚上一直咳嗽。"],
    ["Are you taking any medication at the moment?", "你现在在服用什么药吗？"],
    ["Just my usual allergy tablets.", "只有平时吃的抗过敏药。"],
    ["All right. I'd like to take a look at your throat.", "好的。我想检查一下你的咽喉。"],
    ["Sure. Do you need me to sit up?", "好。需要我坐直吗？"],
  ], [["What brings you in today?", "今天哪里不舒服？"], ["a sore throat", "咽喉疼痛"], ["It's worse when I swallow.", "吞咽时更疼。"]]),

  scene("phone", "打电话预约", "Booking by phone", PhoneCall, "A2", [
    ["Green Street Salon. How can I help?", "这里是格林街美发店。有什么可以帮您？"],
    ["Hi, I'd like to book a haircut for Saturday.", "你好，我想预约周六理发。"],
    ["Do you have a particular time in mind?", "您想约几点呢？"],
    ["Anything before noon would be great.", "中午之前都可以。"],
    ["We're fully booked in the morning. How about two thirty?", "上午已经约满了。下午两点半怎么样？"],
    ["I can make that. Is Jamie available?", "这个时间我可以。杰米有空吗？"],
    ["Yes. Can I take your name, please?", "有空。请问您怎么称呼？"],
    ["It's Alex Park. That's P, A, R, K.", "我叫亚历克斯·帕克。姓氏拼作 P、A、R、K。"],
    ["You're all set, Alex. See you on Saturday at two thirty.", "约好了，亚历克斯。周六下午两点半见。"],
    ["Thanks so much. Bye!", "非常感谢。再见！"],
  ], [["Do you have a particular time in mind?", "您有想约的时间吗？"], ["We're fully booked.", "已经约满了。"], ["I can make that.", "那个时间我可以。"]]),

  scene("restaurant", "餐厅点餐", "Ordering dinner", Utensils, "A2", [
    ["Are you ready to order, or do you need another minute?", "现在点餐吗，还是再看一会儿？"],
    ["We're ready. What's the soup of the day?", "可以点了。今天的例汤是什么？"],
    ["It's tomato and basil. It comes with fresh bread.", "是番茄罗勒汤，配新鲜面包。"],
    ["I'll have that to start, then the grilled fish.", "那我先来份汤，主菜要烤鱼。"],
    ["Would you like rice or a side salad with the fish?", "烤鱼配米饭还是沙拉？"],
    ["Salad, please. Could I have the dressing on the side?", "沙拉，谢谢。沙拉酱可以单独放吗？"],
    ["Of course. And what would you like to drink?", "当然。您想喝点什么？"],
    ["Just tap water for now, thanks.", "暂时只要自来水，谢谢。"],
  ], [["the soup of the day", "今日例汤"], ["I'll have that to start.", "前菜我就要那个。"], ["the dressing on the side", "沙拉酱另放"]]),

  scene("weather", "天气闲聊", "Talking about weather", CloudSun, "A2", [
    ["So much for that sunny forecast!", "还说今天会是大晴天呢！"],
    ["I know. I got soaked on my way here.", "可不是嘛。我来的路上淋透了。"],
    ["Did you walk all the way from the station?", "你从车站一路走过来的？"],
    ["Yeah. It was only drizzling when I set off.", "是啊，出发时还只是毛毛雨。"],
    ["It looks like it's clearing up now.", "现在看着好像要放晴了。"],
    ["Let's hope so. I'm meant to be playing tennis later.", "但愿吧。我待会儿还约了打网球。"],
    ["You can borrow my umbrella on the way back, just in case.", "回去时你可以借我的伞，以防万一。"],
    ["Thanks! I'll bring it back tomorrow.", "谢谢！我明天带回来还你。"],
  ], [["I got soaked.", "我淋透了。"], ["It's clearing up.", "天要放晴了。"], ["just in case", "以防万一"]]),

  scene("airport", "机场出行", "At the airport", Plane, "B1", [
    ["Hi, I'm flying to Sydney with a connection in Singapore.", "你好，我要飞悉尼，在新加坡转机。"],
    ["May I see your passport? Are you checking any bags?", "请出示护照。您有行李要托运吗？"],
    ["Just this suitcase. Will it go straight through to Sydney?", "就这个箱子。行李会直挂到悉尼吗？"],
    ["Yes, you're booked on a single ticket.", "会的，您订的是联程票。"],
    ["Great. Is there an aisle seat available?", "太好了。还有靠过道的座位吗？"],
    ["I can give you one on the first flight, but the second one's full.", "第一段可以给您安排，第二段已经满了。"],
    ["That works. How much time do I have between flights?", "可以。两班飞机之间有多长时间？"],
    ["An hour and forty minutes. Here are both boarding passes.", "一小时四十分钟。这是两段航程的登机牌。"],
    ["Thanks. Which gate do I need?", "谢谢。我去哪个登机口？"],
    ["Gate twelve. Boarding starts at a quarter past nine.", "十二号登机口。九点一刻开始登机。"],
  ], [["a connection in Singapore", "在新加坡转机"], ["an aisle seat", "靠过道的座位"], ["boarding pass", "登机牌"]]),

  scene("meeting", "工作会议", "A team meeting", BriefcaseBusiness, "B1", [
    ["Shall we get started? How's the customer survey coming along?", "我们开始吧？客户调查进展如何？"],
    ["We've had eighty responses so far, mostly from new users.", "目前收到了八十份回复，大多来自新用户。"],
    ["Anything stand out to you?", "有什么特别引起你注意的吗？"],
    ["Quite a few people said they couldn't find the help page.", "有不少人说找不到帮助页面。"],
    ["Could we add a link to the welcome email?", "能不能在欢迎邮件里加个链接？"],
    ["That's worth a try. I can draft an update this afternoon.", "值得一试。我今天下午可以拟个新版。"],
    ["Great. Could you run it by the support team first?", "好。你能先给客服团队看一下，听听意见吗？"],
    ["Will do. When do we need the final version?", "没问题。最终版什么时候要？"],
    ["By Thursday, so we can send it out on Friday.", "周四之前，这样周五就能发出去。"],
    ["Sounds good. I'll follow up after lunch.", "好的。我午饭后就跟进。"],
  ], [["How's it coming along?", "进展如何？"], ["That's worth a try.", "值得一试。"], ["run it by the team", "让团队过目并征求意见"]]),

  scene("plans", "邀约朋友", "Making plans", Ticket, "A2", [
    ["Are you free on Saturday night?", "你周六晚上有空吗？"],
    ["I think so. What did you have in mind?", "应该有。你有什么打算？"],
    ["There's an outdoor film screening in the park. Want to come?", "公园里有场露天电影。想一起去吗？"],
    ["I'm in! What time does it start?", "我去！几点开始？"],
    ["At eight, but let's get there early to grab a spot.", "八点，不过我们早点到，找个好位置。"],
    ["How about meeting at the main gate at seven?", "七点在正门见怎么样？"],
    ["Works for me. I'll bring a blanket.", "我没问题。我带条毯子。"],
    ["Then I'll take care of the snacks. See you there!", "那零食就交给我。到时候见！"],
  ], [["What did you have in mind?", "你有什么打算？"], ["I'm in!", "算我一个！"], ["Works for me.", "我没问题。"]]),
];

export type Scene = typeof scenes[number];
export const drills = [
  { text: "knowledge", ipa: "/ˈnɑːlɪdʒ/", tip: "重音在第一音节。开头的 k 不发音，直接从 /n/ 起音，末尾是 /dʒ/。" },
  { text: "mortgage", ipa: "/ˈmɔːrɡɪdʒ/", tip: "重读第一音节，t 不发音。美音里从 /r/ 直接过渡到 /ɡ/，末尾轻读 /ɪdʒ/。" },
  { text: "island", ipa: "/ˈaɪlənd/", tip: "重音在 /aɪ/，中间的 s 不发音。第二音节的元音弱化为 /ə/。" },
  { text: "Wednesday", ipa: "/ˈwenzdeɪ/", tip: "通常只读两个音节，第一个 d 不发音。重读 WEN，接着连读 /zdeɪ/。" },
  { text: "vegetable", ipa: "/ˈvedʒtəbəl/", tip: "常见读法有三个音节，重读第一音节。/dʒ/ 后直接接 /t/，后两个音节轻而短。" },
  { text: "comfortable", ipa: "/ˈkʌmftərbəl/", tip: "第一音节最响。美式口语中常压缩为三音节，/m/ 后连读 /ft/。四音节读法也可以。" },
  { text: "photograph", ipa: "/ˈfoʊtəɡræf/", tip: "名词“照片”重音在第一音节 PHO。两个 ph 都读 /f/，中间的元音轻读。" },
  { text: "photography", ipa: "/fəˈtɑːɡrəfi/", tip: "变成“摄影”后重音移到第二音节 TOG。第一个音节弱读成 /fə/，和 photograph 对比跟读。" },
];
