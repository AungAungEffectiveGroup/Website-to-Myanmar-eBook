# About This App #

MM ExtractMM Extract သည် documentation link များကို စစ်ဆေးပြီး review လုပ်ရန်နှင့် presentation-ready content အဖြစ် ပြင်ဆင်ရန် တည်ဆောက်ထားသော Expo mobile app ဖြစ်သည်။

App ၏ အဓိကပြဿနာဖြေရှင်းချက်မှာ server က JSON အစား HTML error page သို့မဟုတ် login page ပြန်ပေးသည့်အခါ ဖြစ်တတ်သော JSON Parse error: Unexpected character: < အမှားကို တိတိကျကျရှင်းပြပေးခြင်း ဖြစ်သည်။

Main flowApp သည် workflow သုံးဆင့်ဖြင့် အလုပ်လုပ်သည်။

1.Source — Documentation URL ထည့်ပြီး extract လုပ်ပါ။ URL သည် http:// သို့မဟုတ် https:// ဖြင့် စရပါမည်။

2.Review — Extract လုပ်ထားသော title, content နှင့် headings များကို ပြန်စစ်ပါ။ Related pages, Myanmar translation နှင့် PowerPoint-ready tabs များကို ကြည့်နိုင်ပါသည်။

3.Export — Review ပြီးသော content ကို share/export လုပ်နိုင်ပါသည်။Error handlingExtractor သည် response ကို JSON အဖြစ် ချက်ချင်း parse မလုပ်ပါ။ အရင်ဆုံး HTTP status, Content-Type နှင့် response body ကို စစ်ဆေးပါသည်။ HTML response ဖြစ်ပါက page title, headings နှင့် readable text ကို ခွဲထုတ်ပါသည်။ JSON response ဖြစ်ပါက structured content အဖြစ် ပြသပါသည်။ HTML page ကို JSON အဖြစ် ပြန်ပေးထားသည့် server error တွေ့ပါက Burmese error message၊ technical detail နှင့် retry action ကို ပြသပါသည်။ Request သည် 12 seconds အတွင်း မပြီးပါက timeout message ပြပါသည်။

Network သို့မဟုတ် access ပြဿနာရှိသည့်အခါ sample content ဖြင့် Review screen ကို စမ်းကြည့်နိုင်ပါသည်။Project stack•Expo SDK 58•Expo Router•React 

Native•TypeScript•NativeWind-compatible Expo 

starter•Express/tRPC server starter•Drizzle database starter