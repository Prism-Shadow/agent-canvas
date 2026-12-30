At $300 a month you reach about **$19,640** in five years, of which $1,640 is interest.

<Card title="Five years of saving" subtitle="Interest is added monthly">
  <Slider label="Monthly amount" name="monthly" min={50} max={1000} step={50} value={300} format="usd" />
  <Slider label="Yearly rate" name="rate" min={0} max={0.08} step={0.005} value={0.035} format="ratio" />
  <State r={rate / 12} years={range(0, 6)} />
  <State balance={map(years, y => r == 0 ? monthly * 12 * y : round(monthly * (pow(1 + r, 12 * y) - 1) / r))} paid={map(years, y => monthly * 12 * y)} />
  <Row>
    <Stat label="Paid in" value={monthly * 60} format="usd" />
    <Stat label="After five years" value={max(balance)} from={monthly * 60} better="up" format="usd" />
  </Row>
  <Chart kind="line" title="Balance" x={years} xLabel="Year" format="usd" series={[
    { name: "With interest", values: balance },
    { name: "Paid in", values: paid },
  ]} />
  <Callout tone="warning" show={rate > 0.05}>
    A rate above {round(rate * 100, 1)}% is rare for a savings account.
  </Callout>
</Card>

```tsx
<Card title="This is code and stays code">
```

Two things move the result most:

1. how early you start
2. fees, which work like a lower rate

<Choice ask label="What next?" options={["Compare accounts", "Add a one-time deposit"]} />
