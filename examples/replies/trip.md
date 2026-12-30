Three days for two fit into $1,000 if you stay near Kyoto Station and take the bus. This is how I would spread them.

<Steps>
  <Step time="Day 1" title="East: Kiyomizu-dera to Gion">Start at 8, before the tour groups. Walk down Sannenzaka, dinner in Pontocho.</Step>
  <Step time="Day 2" title="West: Arashiyama">Bamboo grove first, then the river. Afternoon at Kinkaku-ji.</Step>
  <Step time="Day 3" title="South: Fushimi Inari">The upper half of the path is empty before 9. Nishiki market for lunch.</Step>
</Steps>

<Card title="What it costs" subtitle="For two, without flights">
  <Row>
    <Stat label="Hotel, 3 nights" value={480} format="usd" />
    <Stat label="Food" value={300} format="usd" />
    <Stat label="Bus and entry" value={110} format="usd" />
    <Stat label="Left over" value={110} format="usd" />
  </Row>
</Card>

To make it yours, I need to know:

<Form title="Your trip" submit="Use these">
  <Input label="First day" name="day" type="date" />
  <Choice label="Pace" name="pace" options={["Easy", "Normal", "Full"]} />
  <Choice label="Also interested in" name="extra" multiple options={["Temples by night", "Tea ceremony", "Cooking class", "Nara, half a day"]} />
</Form>
