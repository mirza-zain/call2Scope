import { ImageResponse } from "next/og";

export const alt = "WARelay — One WhatsApp relay for briefs and orders";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "#f7ede1",
          color: "#1c1917",
          fontFamily: "serif",
        }}
      >
        {/* Brand row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "14px",
            fontSize: "28px",
            fontWeight: 600,
            letterSpacing: "-0.02em",
          }}
        >
          <div
            style={{
              width: "18px",
              height: "18px",
              borderRadius: "9999px",
              background: "#1c1917",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                width: "6px",
                height: "6px",
                borderRadius: "9999px",
                background: "#ee80b7",
              }}
            />
          </div>
          <span>WARelay</span>
        </div>

        {/* Main headline */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "24px",
            maxWidth: "980px",
          }}
        >
          <div
            style={{
              fontSize: "76px",
              fontWeight: 600,
              lineHeight: 1.03,
              letterSpacing: "-0.035em",
              color: "#1c1917",
            }}
          >
            Give your WhatsApp a relay for briefs &amp; orders.
          </div>
          <div
            style={{
              fontSize: "27px",
              lineHeight: 1.4,
              color: "#595149",
              fontFamily: "sans-serif",
            }}
          >
            Voice notes → Project Briefs · Store carts → Tracked ORD-XXXX orders
          </div>
        </div>

        {/* Footer row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: "22px",
            color: "#8b7d6f",
            borderTop: "2px solid #d8c5ae",
            paddingTop: "28px",
            fontFamily: "sans-serif",
          }}
        >
          <span>AI Voice-Note Intake · WhatsApp Checkout API</span>
          <span style={{ color: "#e8552d" }}>5-day free trial</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
