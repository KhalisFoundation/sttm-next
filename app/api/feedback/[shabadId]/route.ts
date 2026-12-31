import { NextRequest, NextResponse } from 'next/server';

import { isAllowedOrigin } from '../../_lib/allowed-origins';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ shabadId: string }> },
) {
  try {
    if (!isAllowedOrigin(request)) {
      return NextResponse.json({ status: 'error', message: 'Access denied' }, { status: 403 });
    }
    const { shabadId } = await params;
    if (!/^\d+$/.test(shabadId)) {
      return NextResponse.json({ status: 'error', message: 'Invalid shabad id' }, { status: 400 });
    }
    const { email } = await request.json();

    const sodhApi = process.env.SODH_API;
    if (!sodhApi) {
      return NextResponse.json(
        { status: 'error', message: 'Feedback service not configured' },
        { status: 500 },
      );
    }

    const response = await fetch(`${sodhApi}/api/sttm-shabad-feedback/${shabadId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error('Feedback error:', error);
    return NextResponse.json(
      { status: 'error', message: 'Internal server error' },
      { status: 500 },
    );
  }
}
