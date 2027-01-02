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
          background: "#f3f1e7",
          color: "#17211b",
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
              background: "#17211b",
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
                background: "#c7e06a",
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
              color: "#17211b",
            }}
          >
            Give your WhatsApp a relay for briefs &amp; orders.
          </div>
          <div
            style={{
              fontSize: "27px",
              lineHeight: 1.4,
              color: "#4f5a53",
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
            color: "#7b857d",
            borderTop: "2px solid #d0ccb9",
            paddingTop: "28px",
            fontFamily: "sans-serif",
          }}
        >
          <span>AI Voice-Note Intake · WhatsApp Checkout API</span>
          <span style={{ color: "#16875a" }}>5-day free trial</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
