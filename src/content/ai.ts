// The short AI page, from ROF's September asks: the coolest parts only, specific about what it does,
// no numbers section, no hardware, no approval badges.

export const ai = {
  title: 'How I use AI',
  lead: 'I run my own AI assistant. It handles my university admin, email and outreach, on a harness I put together around several models.',
  parts: [
    {
      id: 'university',
      title: 'University admin',
      text: 'It logs into Brightspace on its own, two-factor code included, and syncs every assignment and deadline to my calendar. For each assignment it writes a short brief: what is being asked, the learning objectives and how to approach it.',
    },
    {
      id: 'email',
      title: 'Email',
      text: 'It sorts incoming email as it arrives and drafts replies in my voice. Anything that looks like a scam or asks for money is passed to me instead of answered.',
    },
    {
      id: 'outreach',
      title: 'Outreach, end to end',
      text: 'It finds and checks leads, writes each email from a set template, sends them on a schedule and watches for replies and opt-outs.',
    },
  ],
  harness: {
    title: 'The harness underneath',
    text: [
      'The harness is the runtime around the models. It gives each agent its tools, its memory and its limits, and logs every step it takes.',
      'Claude Code, Codex and OpenCode all run under it as one assistant with one memory. Local models take the routine work, and background jobs run on a timetable rather than on request.',
    ],
    engines: ['Claude Code', 'Codex', 'OpenCode', 'Local models'],
    layer: ['Tools', 'Memory', 'Limits', 'Logs'],
    tools: ['Shell and files', 'Browser', 'Mail', 'Calendar'],
    jobs: ['University admin', 'Email', 'Outreach'],
  },
  art: {
    src: '/images/art/ai.webp',
    alt: 'Cyanotype of envelopes, a calendar and a phone linked to a central hub',
  },
}
