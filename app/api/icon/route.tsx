import { ImageResponse } from 'next/og';

export const runtime = 'edge';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const size = parseInt(searchParams.get('size') || '192');

  return new ImageResponse(
    (
      <div
        style={{
          width: size,
          height: size,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#0891b2',
          borderRadius: size * 0.2,
          fontSize: size * 0.4,
          fontWeight: 800,
          color: 'white',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        HZ
      </div>
    ),
    {
      width: size,
      height: size,
    }
  );
}
