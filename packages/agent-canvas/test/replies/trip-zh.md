三天两晚的杭州行程，人均大约 **1,400 元**，周二到周四出发最省。

<Steps>
  <Step title="西湖与断桥" time="第一天">
    下午到，先走湖边。

    - 断桥 → 白堤 → 平湖秋月
    - 晚饭在湖滨

  </Step>
  <Step title="灵隐寺" time="第二天">早上七点半前到，人少。</Step>
  <Step title="龙井村" time="第三天">中午返程。</Step>
</Steps>

<Chart kind="bar" title="花费" x={["交通", "住宿", "餐饮"]} series={[{ name: "人均", values: [420, 560, 420] }]} format="cny" />

<Form title="告诉我这些，我来细化" submit="填进消息框">
  <Choice label="节奏" name="pace" options={["轻松", "紧凑"]} />
  <Input label="人数" name="people" type="number" value={2} unit="人" />
  <Input label="出发日期" name="day" type="date" />
</Form>
