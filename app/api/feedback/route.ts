import { NextRequest, NextResponse } from 'next/server';

import { isAllowedOrigin } from '../_lib/allowed-origins';

export async function POST(request: NextRequest) {
  try {
    // State-changing route: reject when the Origin/Referer is missing as well as
    // when it isn't allowlisted (a bare `origin && …` check is bypassable by
    // omitting the header). Browsers always send Origin on a POST, so in-app
    // submissions are unaffected.
    if (!isAllowedOrigin(request)) {
      return NextResponse.json(
        { status: 'error', message: 'Access denied' },
        { status: 403 },
      );
    }

    const { email, shabadId, rating, overallFeedback, verses } = await request.json();
    if (!shabadId || !rating) {
      return NextResponse.json(
        { status: 'error', message: 'Missing required fields' },
        { status: 400 },
      );
    }

    const sodhApi = process.env.SODH_API;
    if (!sodhApi) {
      return NextResponse.json(
        { status: 'error', message: 'Feedback service not configured' },
        { status: 500 },
      );
    }

    const response = await fetch(`${sodhApi}/api/sttm-shabad-feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        shabadId,
        starRatings: rating,
        feedbackText: overallFeedback,
        verses,
      }),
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
