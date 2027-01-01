# Card

<Card title="Hotel, Kyoto" subtitle="Near the station" source="Example Travel" asOf="2026-12-20">
  Quiet, small rooms, **breakfast included**.
  <Row>
    <Stat label="Per night" value={180} format="usd" />
    <Stat label="Total" value={nights * 180} format="usd" />
  </Row>
  <Slider label="Nights" name="nights" min={1} max={10} value={3} />
  <Callout tone="warning" show={nights > 5}>Over your $1,000 budget.</Callout>
</Card>

# Cards side by side

<Row>
  <Card title="Plan A">Pay each month, leave any time.</Card>
  <Card title="Plan B">Pay once a year and save two months.</Card>
</Row>

# Stats

<Row>
  <Stat label="Revenue" value={1284000} from={1130000} better="up" format="usd" note="Fourth quarter" />
  <Stat label="Error rate" value={2.4} from={3.1} better="down" format="percent" />
  <Stat label="Response time" value={420} from={380} better="down" unit="ms" />
  <Stat label="Status" value="On track" />
</Row>

# Stats, narrow

<Row>
  <Stat label="Revenue" value={1284000} from={1130000} better="up" format="usd" />
  <Stat label="Error rate" value={2.4} from={3.1} better="down" format="percent" />
  <Stat label="Orders" value={5120} />
  <Stat label="Visitors" value={48000} format="compact" />
</Row>

# One stat

<Stat label="Distance" value={42.2} unit="km" />

# Line chart

<Chart kind="line" title="Requests a day" x={["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]} series={[{name: "Web", values: [12000, 13400, 12900, 15800, 17200, 16900, 18400, 19100, 21000, 22800, 22100, 24600]}, {name: "API", values: [4000, 5200, 7100, 8800, 9900, 12600, 14100, 16800, 19900, 23400, 26100, 29800]}]} />

# Line chart with gaps and below zero

<Chart kind="line" title="Temperature" unit="°C" x={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]} series={[{name: "Night", values: [-3, -5, null, 1, 2, -1, -4]}, {name: "Day", values: [4, 2, null, 7, 9, 6, 3]}]} />

# Bar chart

<Chart kind="bar" title="Tickets" x={["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]} series={[{name: "Tickets", values: [310, 295, 402, 455, 390, 340]}]} />

# Bar chart with three series

<Chart kind="bar" title="Sales by region" format="usd" xLabel="Quarter" x={["Q1", "Q2", "Q3", "Q4"]} series={[{name: "North", values: [42000, 51000, 48000, 63000]}, {name: "South", values: [31000, 29000, 36000, 41000]}, {name: "West", values: [18000, 24000, 27000, 25000]}]} />

# Bar chart of before and now

<Card title="Exam results">
<Row>
<Stat label="Maths" value={85} from={72} />
<Stat label="English" value={90} from={93} />
<Stat label="Physics" value={78} from={65} />
</Row>
<Chart kind="bar" x={["Maths", "English", "Physics"]} series={[{name: "Final", values: [85, 90, 78]}, {name: "Midterm", values: [72, 93, 65]}]} />
</Card>

# Bar chart with long names

<Chart kind="bar" title="Where visitors go on" format="ratio" x={["Visit to product view", "Product view to cart", "Cart to checkout", "Checkout to order"]} series={[{name: "Next step", values: [0.129, 0.185, 0.557, 0.8]}]} />

# Bar chart, narrow

<Chart kind="bar" title="Gains and losses" format="usd" x={["January", "February", "March", "April", "May"]} series={[{name: "Result", values: [1200, -400, 800, -900, 1500]}]} />

# Steps

<Steps>
  <Step title="Loosen the nuts">A quarter turn, with the wheel still on the ground.</Step>
  <Step title="Lift the car">
    At the marked point only.
    <Callout tone="danger">Never put any part of your body under the car.</Callout>
  </Step>
  <Step title="Change the wheel" />
</Steps>

# Steps in time

<Steps>
  <Step time="1961" title="Kennedy sets the goal">To land a man on the Moon before the decade is out.</Step>
  <Step time="1968" title="Apollo 8 orbits the Moon" />
  <Step time="July 20, 1969" title="Apollo 11 lands">Armstrong and Aldrin stay for 21 hours.</Step>
</Steps>

# Callouts

<Callout tone="info" title="Good to know">The office is closed on **Fridays**.</Callout>
<Callout tone="success">All checks passed.</Callout>
<Callout tone="warning" title="Expires soon">Your passport must be valid for six months.</Callout>
<Callout tone="danger">This deletes the data of all users.</Callout>

# Details

<Details title="How this was worked out">Each month's deposit earns interest from the next month on: `balance = balance * (1 + r) + deposit`.</Details>

# Inputs

<Card title="Calculator">
  <Input label="Price" name="price" type="number" value={240} unit="USD" />
  <Input label="Name on the invoice" name="who" placeholder="Company or person" />
  <Input label="Date" name="date" type="date" value="2027-01-15" />
  <Input label="Time" name="time" type="time" value="09:30" />
  <Stat label="With 19% tax" value={price * 1.19} format="usd" />
</Card>

# Choices

<Card title="Your setup">
  <Choice label="Size" name="size" options={["Small", "Medium", "Large"]} value="Medium" />
  <Choice label="Storage" name="disk" options={[{label: "256 GB", value: 256, description: "Enough for documents and photos"}, {label: "1 TB", value: 1024, description: "For video and games"}]} />
  <Choice label="Extras" name="extras" multiple options={["Case", "Charger", "Headphones"]} value={["Charger"]} />
  <Choice label="Country" name="country" options={["Austria", "Belgium", "Denmark", "Finland", "France", "Germany", "Italy", "Spain"]} />
</Card>

# Question

<Choice label="Which one shall I book?" name="book" ask options={[{label: "The early train", value: "early", description: "07:12, direct, $48"}, {label: "The late train", value: "late", description: "10:40, one change, $29"}]} />

# Question, answered

<Choice label="Which one shall I book?" name="book" ask value="late" options={[{label: "The early train", value: "early", description: "07:12, direct, $48"}, {label: "The late train", value: "late", description: "10:40, one change, $29"}]} />

# Form

<Form title="About the trip" submit="Plan it">
  <Input label="Where to" name="to" placeholder="City or country" />
  <Slider label="Budget" name="budget" min={200} max={5000} step={100} value={1200} format="usd" />
  <Choice label="Travelling with" name="with" options={["Alone", "Partner", "Family"]} />
</Form>

# Form, answered

<Form title="About the trip" submit="Plan it">
  <Input label="Where to" name="to" value="Kyoto" />
  <Slider label="Budget" name="budget" min={200} max={5000} step={100} value={1800} format="usd" />
  <Choice label="Travelling with" name="with" options={["Alone", "Partner", "Family"]} value="Partner" />
</Form>

# Chart, still arriving

Here is how it went.

<Chart kind="line" title="Requests a day" x={["Jan", "Feb"

# Card, still arriving

<Card title="Your savings">
  <Row>
    <Stat label="In the end" value={183000} format="usd" />
    <Stat label="Paid

# Text

## A heading

Some text with **weight**, _stress_, `code` and [a link](https://example.com).

- One
- Two
  - Two and a half

| City  | Nights | Price |
| ----- | -----: | ----: |
| Kyoto |      3 |  $540 |
| Nara  |      1 |  $120 |

```js
const total = nights * price;
```

> Quoted from somewhere.

# Terminal

<Terminal title="Sign in to Acme" command="acme login" />

# Terminal with a note of the host

<Terminal title="Sign in to Acme" command="acme login" />

# Terminal, several lines

<Terminal title="Set up the deploy key" command="ssh-keygen -t ed25519 -C deploy -f ~/.ssh/deploy
cat ~/.ssh/deploy.pub | acme keys add --name 'build box' --expires 90d --read-only --project website-production" />

# Terminal with characters that nobody sees

<Terminal title="List the folder" command={"ls \u202Etxt.exe\u200B"} />

# Terminal in a card

<Card title="Publishing" subtitle="Two steps are left">
  The site is built and waits for your account.
  <Terminal title="Sign in to Acme" command="acme login" />
  <Callout tone="info">The session lasts for a week.</Callout>
</Card>

# Terminal that can only be read

<Terminal title="Sign in to Acme" command="acme login" />
