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
          background:
            "radial-gradient(ellipse 80% 70% at 50% 0%, #1c2e27 0%, #111514 55%, #0d0e0e 100%)",
          color: "#f5f4f0",
          fontFamily: "sans-serif",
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
              width: "14px",
              height: "14px",
              borderRadius: "9999px",
              background: "#78cca9",
            }}
          />
          <span>WARelay</span>
        </div>

        {/* Main headline */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "24px",
            maxWidth: "920px",
          }}
        >
          <div
            style={{
              fontSize: "68px",
              fontWeight: 600,
              lineHeight: 1.06,
              letterSpacing: "-0.04em",
              color: "#f5f4f0",
            }}
          >
            One WhatsApp relay for briefs and orders.
          </div>
          <div
            style={{
              fontSize: "28px",
              lineHeight: 1.4,
              color: "#bdc2bf",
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
            color: "#969d99",
            borderTop: "1px solid #2a2f2d",
            paddingTop: "28px",
          }}
        >
          <span>AI Voice-Note Intake · WhatsApp Checkout API</span>
          <span style={{ color: "#78cca9" }}>Early Access Waitlist</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
