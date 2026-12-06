import { ImageResponse } from 'next/og';

export const alt = 'MayurienShop — Little Things, Big Happiness!';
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
          backgroundColor: '#fcf9f8',
          fontFamily: 'sans-serif',
        }}
      >
        {/* Left Brand Panel */}
        <div
          style={{
            width: '54%',
            height: '100%',
            backgroundColor: '#25242d',
            color: '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            padding: '56px 52px',
            borderRight: '6px solid #1c1b1b',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              backgroundColor: '#ffe081',
              color: '#231b00',
              padding: '8px 18px',
              borderRadius: '999px',
              fontSize: 20,
              fontWeight: 700,
              marginBottom: 24,
              alignSelf: 'flex-start',
            }}
          >
            PASTEL STATIONERY STORE
          </div>

          <div
            style={{
              fontSize: 64,
              fontWeight: 800,
              letterSpacing: '-0.02em',
              lineHeight: 1.05,
              color: '#ffffff',
              marginBottom: 14,
            }}
          >
            MayurienShop
          </div>

          <div
            style={{
              fontSize: 28,
              fontWeight: 700,
              color: '#d0bcff',
              marginBottom: 24,
            }}
          >
            Little Things, Big Happiness!
          </div>

          <div
            style={{
              width: '100%',
              height: 3,
              backgroundColor: '#674ba7',
              marginBottom: 24,
            }}
          />

          <div
            style={{
              fontSize: 22,
              lineHeight: 1.45,
              color: '#e6e1ea',
            }}
          >
            Planner, jurnal estetik, alat tulis gemas, dan aksesori meja pilihan untuk hari-hari lebih rapi &amp; ceria.
          </div>
        </div>

        {/* Right Showcase Panel */}
        <div
          style={{
            width: '46%',
            height: '100%',
            backgroundColor: '#eaddff',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            padding: '44px',
          }}
        >
          <div
            style={{
              width: '100%',
              backgroundColor: '#ffffff',
              border: '5px solid #1c1b1b',
              borderRadius: 28,
              padding: '34px 30px',
              display: 'flex',
              flexDirection: 'column',
              gap: 18,
              boxShadow: '10px 10px 0px #1c1b1b',
            }}
          >
            <div
              style={{
                fontSize: 24,
                fontWeight: 800,
                color: '#674ba7',
              }}
            >
              Kenapa Belanja di MayurienShop?
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                fontSize: 20,
                fontWeight: 700,
                color: '#1c1b1b',
              }}
            >
              <div>• Kurasi Stationery &amp; Desk Decor Estetik</div>
              <div>• Promo Voucher &amp; Poin Member</div>
              <div>• Asisten Belanja Tanya CS AI</div>
              <div>• Checkout Cepat &amp; Lacak Pesanan</div>
            </div>

            <div
              style={{
                marginTop: 8,
                backgroundColor: '#ffd9e3',
                color: '#3e0020',
                border: '3px solid #1c1b1b',
                borderRadius: 14,
                padding: '10px 16px',
                fontSize: 20,
                fontWeight: 800,
                alignSelf: 'flex-start',
              }}
            >
              mayurien.com
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
