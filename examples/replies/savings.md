At 4% a year, $500 a month grows to about **$183,000** in 20 years. You pay in $120,000 of it; the rest is interest.

<Card title="Your savings" subtitle="$500 a month, compounded monthly">
  <State r={rate / 12} total={monthly * (pow(1 + r, years * 12) - 1) / r} paid={monthly * 12 * years} />
  <Row>
    <Stat label="In the end" value={round(total)} format="usd" />
    <Stat label="Paid in" value={paid} format="usd" />
    <Stat label="Interest" value={round(total - paid)} format="usd" />
  </Row>
  <Chart kind="line" x={range(0, years)} xLabel="Years" format="usd"
    series={[{name: "Balance", values: map(range(0, years), y => round(monthly * (pow(1 + r, y * 12) - 1) / r))},
             {name: "Paid in", values: map(range(0, years), y => monthly * 12 * y)}]} />
  <Slider label="Monthly amount" name="monthly" min={100} max={2000} step={50} value={500} format="usd" />
  <Slider label="Interest a year" name="rate" min={0.01} max={0.08} step={0.0025} value={0.04} format="ratio" />
  <Slider label="Years" name="years" min={5} max={40} value={20} />
</Card>

Two things move it more than the rest: **time**, because interest earns interest, and the **rate**, which no bank guarantees for 20 years.

<Callout tone="warning">Inflation of 2% a year would leave the buying power of about $123,000 of today.</Callout>
