// Zreela Story Flow — Shot Director and Camera Move presets.
// Location: src/lib/story/shot-director.ts
//
// Our own plain-language presets for directing one scene at a time:
// one shot, one action, one camera move. Picking from these lists
// costs no model credits; they only build a clear prompt the user
// can copy into Story Studio or keep in the Story Flow package.
// Method adopted in spirit from director-style shot teaching
// (name the shot, set lens, height and distance, then move once);
// every preset, wording and wireframe below is written by Brandavox.

export interface CameraMovePreset {
  id: string;
  name: string;
  /** Plain meaning a lay person can understand. */
  meaning: string;
  /** When this shot earns its place. */
  when: string;
  lens: string;
  height: string;
  distance: string;
  /** Prompt fragment describing the framing. */
  prompt: string;
  /** Wireframe geometry for the preview sketch (0-100 box). */
  wire: {
    horizonY: number;
    subject: { x: number; y: number; w: number; h: number };
    camera: { x: number; y: number };
    /** Optional foreground frame (windshield, shoulder, doorway). */
    frame?: 'windshield' | 'shoulder' | 'none';
    /** Focus cue: which plane is sharp. */
    focus?: 'foreground' | 'subject' | 'background';
  };
}

export const CAMERA_MOVES: CameraMovePreset[] = [
  {
    id: 'rack-focus',
    name: 'Rack Focus',
    meaning: 'The picture starts sharp on something near the camera, then the sharpness moves to the person behind it. Your eye follows the focus.',
    when: 'Use it to reveal the person, or to move attention from an object to the face that matters.',
    lens: '50mm, wide open (soft background)',
    height: 'Eye level with the subject',
    distance: 'Foreground object close, subject 2 to 3 metres behind it',
    prompt: 'rack focus shot, foreground object sharp first then focus pulls smoothly to the subject behind it, shallow depth of field, soft blurred background',
    wire: { horizonY: 55, subject: { x: 58, y: 28, w: 18, h: 44 }, camera: { x: 8, y: 52 }, focus: 'subject' },
  },
  {
    id: 'long-lens',
    name: 'Long Lens',
    meaning: 'The camera stands far away and zooms in, so the background looks big and close behind the person, like stacked layers.',
    when: 'Use it for a powerful, cinematic feel in a busy street or market, where the place presses in around the person.',
    lens: '135mm telephoto, compressed background',
    height: 'Eye level, far back',
    distance: '15 to 30 metres away, zoomed in tight',
    prompt: 'long lens telephoto shot from far away, compressed background layers stacked behind the subject, subject sharp, background large and soft',
    wire: { horizonY: 50, subject: { x: 62, y: 24, w: 22, h: 52 }, camera: { x: 6, y: 50 }, focus: 'subject' },
  },
  {
    id: 'worms-eye',
    name: "Worm's Eye",
    meaning: 'The camera sits on the ground looking up, so the person towers over the viewer like a giant.',
    when: 'Use it to make a person look strong, proud or larger than life, for example a founder or a preacher.',
    lens: '24mm wide, looking up',
    height: 'Ground level, tilted up',
    distance: '1 to 2 metres from the feet',
    prompt: "worm's eye view from ground level looking up, subject towering against the sky, strong powerful low perspective, wide lens",
    wire: { horizonY: 82, subject: { x: 44, y: 8, w: 24, h: 74 }, camera: { x: 50, y: 94 }, focus: 'subject' },
  },
  {
    id: 'through-windshield',
    name: 'Through Windshield',
    meaning: 'We watch the person through a car windshield, with the glass and dashboard framing the picture.',
    when: 'Use it for a journey, a driver thinking, or a quiet moment before stepping out into the day.',
    lens: '35mm, framed by the car interior',
    height: 'Seated driver height, inside the car',
    distance: 'Subject just outside or inside the front seats',
    prompt: 'shot through a car windshield, dashboard and glass reflections framing the subject, natural daylight, intimate travel mood',
    wire: { horizonY: 48, subject: { x: 44, y: 30, w: 20, h: 36 }, camera: { x: 50, y: 90 }, frame: 'windshield', focus: 'subject' },
  },
  {
    id: 'profile-tracking',
    name: 'Profile Tracking',
    meaning: 'The camera moves beside the person at the same speed, keeping their side profile steady while the background slides past.',
    when: 'Use it for walking and thinking scenes, where the journey matters as much as the words.',
    lens: '40mm, side profile kept sharp',
    height: 'Shoulder height, moving sideways with the subject',
    distance: '2 to 3 metres to the side',
    prompt: 'profile tracking shot moving alongside the walking subject, side view held steady, background sliding past with gentle motion blur',
    wire: { horizonY: 58, subject: { x: 46, y: 26, w: 16, h: 48 }, camera: { x: 20, y: 50 }, focus: 'subject' },
  },
  {
    id: 'follow',
    name: 'Follow',
    meaning: 'The camera walks behind the person, so we go where they go and see what they are heading towards.',
    when: 'Use it to pull the viewer into the story, entering a shop, a church or a new place with the person.',
    lens: '28mm wide, behind the subject',
    height: 'Shoulder height, behind and slightly above',
    distance: '2 metres behind the subject',
    prompt: 'follow shot from behind the subject walking forward, camera moving with them, destination visible ahead, immersive point of view',
    wire: { horizonY: 46, subject: { x: 44, y: 34, w: 20, h: 44 }, camera: { x: 50, y: 92 }, focus: 'subject' },
  },
  {
    id: 'top-down',
    name: 'Top-Down',
    meaning: 'The camera looks straight down from above, like a map. Hands, a table or a record book fill the picture.',
    when: 'Use it to show work clearly: counting money, writing records, preparing food or laying out tools.',
    lens: '35mm, pointing straight down',
    height: 'Directly overhead, 1.5 to 2 metres up',
    distance: 'Close enough that the table fills the frame',
    prompt: 'top-down overhead shot looking straight down at the table, hands and objects laid out flat and clear, even soft light',
    wire: { horizonY: 0, subject: { x: 30, y: 30, w: 40, h: 40 }, camera: { x: 50, y: 8 }, focus: 'subject' },
  },
  {
    id: 'over-shoulder',
    name: 'Over Shoulder',
    meaning: 'We look past one person\'s shoulder at the other person, so we feel part of the conversation.',
    when: 'Use it for advice, teaching or a serious talk between two people.',
    lens: '50mm, foreground shoulder soft',
    height: 'Eye level, just behind one shoulder',
    distance: 'Shoulder close in front, subject 1 to 2 metres away',
    prompt: 'over the shoulder shot, soft blurred shoulder in the foreground, subject facing camera in clear focus, conversation framing',
    wire: { horizonY: 52, subject: { x: 56, y: 26, w: 20, h: 46 }, camera: { x: 14, y: 54 }, frame: 'shoulder', focus: 'subject' },
  },
  {
    id: 'push-in',
    name: 'Push-In',
    meaning: 'The camera slowly moves closer to the face, so the feeling grows stronger as the words land.',
    when: 'Use it on the most important line, the truth the whole story has been building towards.',
    lens: '50mm, slow steady move closer',
    height: 'Eye level with the subject',
    distance: 'Starts 3 metres away, ends close on the face',
    prompt: 'slow push-in towards the subject face, starting medium and ending close, steady movement, emotion building',
    wire: { horizonY: 52, subject: { x: 42, y: 22, w: 26, h: 52 }, camera: { x: 50, y: 92 }, focus: 'subject' },
  },
  {
    id: 'crane-up',
    name: 'Crane Up',
    meaning: 'The camera rises up and away, opening from the person to the whole place around them.',
    when: 'Use it at the end, to leave the viewer with hope, scale or the full picture of the place.',
    lens: '24mm wide, rising and tilting down gently',
    height: 'Starts at eye level, rises high above',
    distance: 'Starts close, ends wide over the scene',
    prompt: 'crane up shot rising from the subject to reveal the whole place around them, wide hopeful ending frame, smooth upward movement',
    wire: { horizonY: 62, subject: { x: 46, y: 52, w: 14, h: 30 }, camera: { x: 82, y: 14 }, focus: 'subject' },
  },
];

export interface ShotPreset {
  id: string;
  name: string;
  meaning: string;
  when: string;
  prompt: string;
}

export const SHOT_PRESETS: ShotPreset[] = [
  { id: 'overhead', name: 'Overhead', meaning: 'The camera is above, looking down at the scene.', when: 'When the layout of a table, desk or room must be clear.', prompt: 'overhead camera angle looking down' },
  { id: 'dutch', name: 'Dutch', meaning: 'The camera is tilted to one side, so the picture leans.', when: 'When something feels wrong, tense or unsettled.', prompt: 'dutch angle, camera tilted for tension' },
  { id: 'pov', name: 'POV', meaning: 'We see through the person\'s own eyes, as if we are them.', when: 'When the viewer must feel the moment first-hand.', prompt: 'point of view shot through the subject eyes' },
  { id: 'tracking', name: 'Tracking', meaning: 'The camera travels with the person, keeping them steady in frame.', when: 'When the person is walking or moving through a place.', prompt: 'tracking camera movement travelling with the subject' },
  { id: 'wide', name: 'Wide', meaning: 'The whole place is in the picture and the person is small inside it.', when: 'At the start, to show where we are, or to show scale.', prompt: 'wide establishing shot showing the whole place' },
  { id: 'close-up', name: 'Close-up', meaning: 'The face fills the picture, so every expression shows.', when: 'For emotion and the lines that must be felt.', prompt: 'close-up on the face, expression clear' },
  { id: 'extreme-close-up', name: 'Extreme Close-up', meaning: 'One detail fills the picture: eyes, hands or an object.', when: 'For one powerful detail, like hands counting money.', prompt: 'extreme close-up on one detail, texture and detail sharp' },
  { id: 'low-angle', name: 'Low Angle', meaning: 'The camera is low and looks up, giving the person power.', when: 'To make a person look strong and in charge.', prompt: 'low angle camera looking up at the subject' },
  { id: 'over-shoulder-move', name: 'Over Shoulder', meaning: 'The camera sits behind one shoulder, facing the other person.', when: 'For conversations, advice and teaching moments.', prompt: 'over the shoulder framing during the conversation' },
  { id: 'medium', name: 'Medium', meaning: 'The person is shown from the waist up, the natural talking frame.', when: 'The safe everyday frame for teaching and stories.', prompt: 'medium shot from the waist up' },
];

export function findShot(id: string): ShotPreset {
  return SHOT_PRESETS.find((s) => s.id === id) ?? SHOT_PRESETS.find((s) => s.id === 'medium') ?? SHOT_PRESETS[0];
}

export function findMove(id: string): CameraMovePreset {
  return CAMERA_MOVES.find((m) => m.id === id) ?? CAMERA_MOVES.find((m) => m.id === 'push-in') ?? CAMERA_MOVES[0];
}

/**
 * One action rule: a single simple action in one short sentence.
 * Returns a plain warning when the text chains several actions,
 * or null when it is one clean action.
 */
export function checkOneAction(action: string): string | null {
  const text = action.trim();
  if (!text) return 'Write the one action for this shot, for example: she opens the record book slowly. Keep it to that one action.';
  if (text.length > 140) return 'That action is long. Shorten it to one simple action so the shot stays clear.';
  const sentences = text.split(/[.!?]+/).map((p) => p.trim()).filter(Boolean);
  if (sentences.length > 1) return 'That is more than one action. Keep one action per shot and put the next action in the next shot.';
  if (/\b(and then|then|after that|next,|;)\b/i.test(text)) {
    return 'Words like "then" chain two actions together. Keep one action in this shot; the next action gets its own shot.';
  }
  return null;
}

/** Build the full directed prompt from the three single choices. */
export function buildDirectedPrompt(input: {
  character: string;
  action: string;
  shotId: string;
  moveId: string;
  aspect: '9:16' | '16:9';
}): string {
  const shot = findShot(input.shotId);
  const move = findMove(input.moveId);
  const character = input.character.trim().replace(/[.\s]+$/, '');
  const action = input.action.trim().replace(/[.\s]+$/, '');
  const frame = input.aspect === '9:16' ? 'vertical 9:16 frame' : 'horizontal 16:9 frame';
  return [
    character,
    action ? `one action only: ${action}` : '',
    `${shot.name} shot: ${shot.prompt}`,
    `one camera move only: ${move.name.toLowerCase()} — ${move.prompt}`,
    `lens ${move.lens}, camera height ${move.height.toLowerCase()}, distance ${move.distance.toLowerCase()}`,
    frame,
    'photorealistic, natural light, one subject, one action, one camera move',
  ].filter(Boolean).join(', ') + '.';
}
