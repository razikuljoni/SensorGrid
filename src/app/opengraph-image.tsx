import { ImageResponse } from 'next/og';

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#070B13',
          color: '#F5F7FA',
          padding: '56px 64px',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                backgroundColor: '#111827',
                border: '1px solid #243044',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#22D3EE',
                fontSize: 18,
                fontWeight: 700,
              }}
            >
              SG
            </div>
            <span style={{ fontSize: 24, fontWeight: 700 }}>SensorGrid</span>
          </div>
          <span
            style={{
              fontSize: 16,
              color: '#22D3EE',
              border: '1px solid #243044',
              backgroundColor: '#111827',
              padding: '6px 14px',
              borderRadius: 999,
            }}
          >
            Self-hosted · No cloud · No account
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ fontSize: 64, fontWeight: 900, letterSpacing: '-0.03em', lineHeight: 1.05 }}>
            Connect. Observe. Automate.
          </div>
          <div style={{ fontSize: 24, color: '#9CA3AF', maxWidth: 900 }}>
            Self-hosted IoT device intelligence — realtime telemetry, automations, and alerts for
            your sensors.
          </div>
        </div>

        <div style={{ display: 'flex', gap: 18 }}>
          {[
            { name: 'Living Room ESP32', metric: 'Temperature · Humidity', tag: '1' },
            { name: 'Greenhouse Monitor', metric: 'Temperature · Soil Moisture', tag: '2' },
            { name: 'Server Room Gateway', metric: 'Active Alert · Critical', tag: '3' },
          ].map((card) => (
            <div
              key={card.name}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                backgroundColor: '#111827',
                border: '1px solid #243044',
                borderRadius: 16,
                padding: '20px 22px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 18, fontWeight: 700 }}>{card.name}</span>
                <span
                  style={{
                    fontSize: 14,
                    color: '#22D3EE',
                    border: '1px solid #22D3EE',
                    borderRadius: 999,
                    padding: '2px 8px',
                  }}
                >
                  {card.tag}
                </span>
              </div>
              <div style={{ fontSize: 15, color: '#9CA3AF', marginTop: 12 }}>{card.metric}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
