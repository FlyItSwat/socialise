/**
 * Combinatorial copy & experience-blueprint repository for SOCIALISE.
 * Smartly mixes natural phrases, sensory beats, mini-challenges, and social twists
 * so discovery cards, generated plans, and MCQ quiz prompts never feel repetitive.
 */
import type { CompanyType, ExperienceStep, MoodSelection } from './types.ts';

export type VenueVibeKey =
  | 'park'
  | 'creative'
  | 'dessert'
  | 'coffee'
  | 'culture'
  | 'nightlife'
  | 'meal';

export interface TitleGrammar {
  adjectives: string[];
  nouns: string[];
  actions: string[];
  pairings: string[];
  timeHooks: string[];
}

export interface StepBank {
  titles: string[];
  openers: string[];
  middles: string[];
  closers: string[];
  photoPrompts: string[];
}

export interface VibeCopyBank {
  titles: TitleGrammar;
  whyOpeners: string[];
  whyMiddles: string[];
  whyClosers: Record<'any' | CompanyType, string[]>;
  steps: [StepBank, StepBank, StepBank];
  packingCore: string[];
  packingBonus: string[];
}

// ---------------------------------------------------------------------------
// Deterministic PRNG (Mulberry32) + string hash for stable, varied selection
// ---------------------------------------------------------------------------
export function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(arr: readonly T[], rng: () => number, used?: Set<string>): T {
  if (arr.length === 0) {
    throw new Error('Cannot pick from empty pool');
  }
  if (used) {
    const unused = arr.filter((candidate) => {
      const key = typeof candidate === 'string' ? candidate : JSON.stringify(candidate);
      return !used.has(key);
    });
    if (unused.length > 0) {
      const chosen = unused[Math.floor(rng() * unused.length)];
      const key = typeof chosen === 'string' ? chosen : JSON.stringify(chosen);
      used.add(key);
      return chosen;
    }
  }
  return arr[Math.floor(rng() * arr.length)];
}

function pickMany<T>(arr: readonly T[], count: number, rng: () => number): T[] {
  const copy = [...arr];
  const out: T[] = [];
  const limit = Math.min(count, copy.length);
  for (let i = 0; i < limit; i++) {
    const idx = Math.floor(rng() * copy.length);
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Universal vibe banks (7 families × deep natural phrase matrices)
// ---------------------------------------------------------------------------
export const VIBE_COPY_BANKS: Record<VenueVibeKey, VibeCopyBank> = {
  park: {
    titles: {
      adjectives: [
        'Unhurried', 'Shady', 'Breezy', 'Sun-dappled', 'Quiet', 'Leafy',
        'Golden-hour', 'Unplugged', 'Gentle', 'Airy', 'Slow', 'Restorative',
        'Tucked-away', 'Calm', 'Open-sky', 'Refreshingly slow',
      ],
      nouns: [
        'loop walk', 'green pause', 'stroll', 'breather', 'wander', 'escape',
        'reset', 'afternoon walk', 'tree-lined detour', 'bench break', 'roam', 'air-out',
      ],
      actions: [
        'Catch fresh air', 'Unplug for a bit', 'Take the scenic loop', 'Stretch your legs',
        'Chase golden light', 'Walk off the week', 'Find a quiet bench', 'Breathe easy',
        'Skip the screens', 'Drift along the path', 'Pause under the trees', 'Slow the pace down',
      ],
      pairings: [
        'slow thoughts', 'sky watching', 'easy talk', 'long laughs', 'cold water',
        'light snacks', 'filtered sunlight', 'birds overhead', 'shaded trails', 'warm breeze', 'zero rush',
      ],
      timeHooks: [
        'Early-light', 'Sunset', 'Late-afternoon', 'Weekend', 'Midday', 'Soft-evening',
        'Sunday-style', 'Post-work', 'Clear-sky', 'Breezy',
      ],
    },
    whyOpeners: [
      'A refreshing pocket of green where',
      'Exactly the kind of open-air corner where',
      'An effortless outdoor breather where',
      'Just far enough from traffic noise that',
      'A shady, wide-open stretch where',
      'One of those easy neighbourhood escapes where',
      'A quiet reset spot where',
      'Made for days when screens feel loud and',
      'No bookings or dress code needed — here',
      'A gentle slice of outdoors where',
      'Bright skies and generous canopy mean',
      'Perfect for unhurried steps because',
    ],
    whyMiddles: [
      'you can wander without checking the clock',
      'the pace naturally drops to half-speed',
      'fresh air does half the unwinding for you',
      'every turn opens up a calmer corner',
      'shade, breeze, and birdsong set the mood',
      'there is room to roam or sit completely still',
      'golden light catches the trees late in the day',
      'conversations flow way easier while walking',
      'simple moments feel like a mini holiday',
      'you get a proper mental clear-out in under two hours',
      'quiet paths replace crowded sidewalks',
      'you can follow curiosity instead of a schedule',
    ],
    whyClosers: {
      any: [
        '— you’ll leave noticeably lighter.',
        'without turning it into a huge trek.',
        'with zero pressure to do anything extra.',
        '— easy to pair with a chilled drink nearby after.',
        'before heading back to the busy part of town.',
        'making a plain hour feel properly spent.',
      ],
      solo: [
        'while enjoying a playlist or pure silence.',
        'with just your thoughts and a good view.',
        'for a clean solo recharge.',
        'at whatever exact walking speed you feel like.',
      ],
      friend: [
        'while catching up properly side by side.',
        'giving you both an easy walk-and-talk rhythm.',
        'so deep conversations happen naturally.',
        'without staring across a noisy table.',
      ],
      group: [
        'with plenty of grass and benches for the whole crew.',
        'so everyone can hang out comfortably without shouting.',
        'making it an effortless group breather.',
        'where people can split off and loop back together.',
      ],
    },
    steps: [
      {
        titles: [
          'Skip the main crowd', 'Take the quieter turn', 'Warm-up loop',
          'Start away from the gate', 'Follow the shade first', 'Ease into the walk',
          'Pick your direction', 'Find the calmest lane', 'Begin with five slow minutes',
          'Spot the best trees',
        ],
        openers: [
          'Once you arrive at {venue}, head straight past the busiest stretch and',
          'Step into {venue}, slip your phone into your pocket, and',
          'Start your loop at {venue} on the shadiest path you spot and',
          'Give yourself an unhurried arrival at {venue} —',
          'Walk through {venue} without a fixed destination at first and',
          'Enter {venue} from the quieter edge and',
          'Begin with a gentle warm-up stride at {venue} and',
          'Take a deep breath at the entrance of {venue} and',
        ],
        middles: [
          'pick the path with the most canopy overhead',
          'trace the outer perimeter for fifteen relaxed minutes',
          'spot three small details you usually rush right past',
          'choose whichever turn looks coolest without checking a map',
          'walk at half your usual weekday speed',
          'listen for birdsong or wind through the leaves as your cue',
          'find a viewpoint where the street noise actually fades out',
          'wander until you reach the calmest bench in sight',
        ],
        closers: [
          'before doubling back.',
          'to let the workday drop away.',
          'with no step-count goals attached.',
          'keeping the start super light.',
          'and settle into the rhythm of the place.',
          'just letting the breeze reset your head.',
        ],
        photoPrompts: [
          'Snap sunlight slipping through the branches above you.',
          'Capture the quietest path curving ahead.',
          'Take a quick sky-and-treetop shot looking straight up.',
          'Frame a shady corner that feels hidden from the city.',
          'Shoot the textures of leaves, bark, or stone underfoot.',
          'Snap a candid mid-walk moment before reaching the bench.',
          'Catch reflections or long shadows stretching across the trail.',
          'Capture the entrance view as your outing begins.',
        ],
      },
      {
        titles: [
          'Claim a pause spot', 'Ten-minute stillness', 'The bench check-in',
          'Middle-of-walk reset', 'Spot & notice game', 'Pause for the breeze',
          'Take five by the water', 'Slow-down pit stop', 'Unplugged checkpoint',
          'Sit with the view',
        ],
        openers: [
          'Pick a comfortable bench or patch of lawn and',
          'Halfway around the loop, take a proper sit-down pause —',
          'Find the nicest patch of filtered sunlight and',
          'Claim a quiet corner overlooking the greenery and',
          'Pause your footsteps right where the breeze hits best and',
          'Take off your bag for fifteen minutes and',
          'Settle into a relaxed spot in the middle stretch and',
          'Switch your phone to silent for ten minutes and',
        ],
        middles: [
          'sip some water while watching how the light shifts',
          'pick your favourite sound, colour, and breeze direction',
          'share one honest highlight and one funny moment from the week',
          'sketch a tiny doodle or jot two lines in your notes app',
          'play a two-minute cloud-spotting or people-watching guess game',
          'let the silence feel comfortable instead of rushing to fill it',
          'spot a flower, bird, or leaf shape you haven’t noticed before',
          'stretch out your shoulders and breathe a little deeper',
        ],
        closers: [
          'until everyone feels properly recharged.',
          'for a genuine mid-day breather.',
          'before picking up the trail again.',
          'while the afternoon stays cool.',
          'keeping the energy warm and effortless.',
          'and savour the rare pause in a busy week.',
        ],
        photoPrompts: [
          'Take a wide shot of your view straight from the bench.',
          'Capture a relaxed candid photo of everyone unwinding.',
          'Snap your water bottle or sunglasses framed by greenery.',
          'Shoot golden light landing across the lawn or water.',
          'Frame a tiny close-up detail you spotted during the pause.',
          'Capture shadows stretching lazily across the ground.',
          'Take a peaceful landscape photo for Memory Lane.',
          'Snap a quick laughing check-in selfie from your seat.',
        ],
      },
      {
        titles: [
          'Loop back slowly', 'Golden-hour finish', 'Cool-down stroll',
          'Easy exit & refreshment', 'One last scenic bend', 'Close out the walk',
          'Trail-end treat', 'Wrap with fresh air', 'Fade out gently',
          'Final stretch home',
        ],
        openers: [
          'When you’re ready to wrap up,',
          'Follow the final bend back toward the street and',
          'End on a high note by taking the slower exit path —',
          'Stand up slowly, stretch once more, and',
          'Close out your time outdoors as the sky softens and',
          'Finish the loop without hurrying and',
          'Head back toward the gate by a slightly different route and',
          'As you leave the greenery behind,',
        ],
        middles: [
          'grab a cold juice, coconut water, or chai on the nearby lane',
          'name the single best moment of the walk before splitting off',
          'pick a cool neighbouring side street to browse for ten minutes',
          'watch the golden light settle on the rooftops along the way',
          'take one last deep breath of crisp outdoor air',
          'snap the sky right as the colours start to shift',
          'decide if you’re craving a snack or heading straight home',
          'wave off the afternoon feeling miles ahead of your couch',
        ],
        closers: [
          'to seal the outing properly.',
          'for a crisp, satisfying finish.',
          'keeping that calm energy right into the evening.',
          'without rushing the transition back to traffic.',
          'leaving you already looking forward to next weekend.',
          'so the whole break feels complete.',
        ],
        photoPrompts: [
          'Snap the sky changing colour as you walk out.',
          'Take a joyful farewell selfie with the trees behind you.',
          'Capture the street light coming on right outside the gate.',
          'Shoot a post-walk chilled drink in hand.',
          'Frame the last long shadow of the afternoon.',
          'Snap a smiling wrap-up shot for your Memory Lane.',
          'Capture the doorway or lane you stepped out into.',
          'Take one parting glance photo down the calm path.',
        ],
      },
    ],
    packingCore: ['Water bottle', 'Comfortable walking shoes', 'Charged phone'],
    packingBonus: ['Sunglasses', 'Cap or light hat', 'Small umbrella', 'Sunscreen', 'Earphones', 'Light napkin or tissues'],
  },

  creative: {
    titles: {
      adjectives: [
        'Tactile', 'Hands-on', 'Curious', 'Playful', 'Inventive', 'Unhurried',
        'Artful', 'Inspiring', 'Makers’', 'Offbeat', 'Crafty', 'Bold',
        'Expressive', 'Imaginative', 'Spark-filled', 'Joyfully messy',
      ],
      nouns: [
        'session', 'detour', 'afternoon', 'studio break', 'workshop vibe',
        'creative reset', 'art crawl', 'discovery', 'playdate', 'making hour',
        'deep dive', 'corner',
      ],
      actions: [
        'Make something real', 'Get your hands busy', 'Follow curiosity', 'Try a new craft',
        'Spark fresh ideas', 'Trade screens for texture', 'Explore bold shapes', 'Create from scratch',
        'Build a keepsake', 'Play with colour', 'Chase inspiration', 'Slow-browse the craft',
      ],
      pairings: [
        'raw clay', 'fresh sketches', 'good chatter', 'bold textures', 'new perspectives',
        'messy laughs', 'quiet focus', 'handmade finds', 'warm light', 'real craft',
      ],
      timeHooks: [
        'Weekend', 'Late-morning', 'Rainy-day', 'Mid-afternoon', 'Unplugged',
        'Curiosity-first', 'Creative', 'Slow-Sunday', 'Off-screen', 'Hands-dirty',
      ],
    },
    whyOpeners: [
      'A brilliant change of pace where',
      'Trade passive scrolling for real texture —',
      'One of those inspiring spaces where',
      'A warm, hands-on corner where',
      'Tailor-made for curious minds because',
      'Even if you claim you aren’t "artsy",',
      'A joyful creative pocket where',
      'Step off autopilot into a space where',
      'Ideal when you want a real memory to hold because',
      'A refreshing studio atmosphere where',
      'Full of colour, craft, and warmth — here',
      'A tactile break from the usual café routine where',
    ],
    whyMiddles: [
      'your hands stay happily busy and time flies',
      'imperfection is half the charm of the experience',
      'you notice textures, colours, and stories up close',
      'focus kicks in naturally without feeling like work',
      'every detail sparks a fun conversation or idea',
      'you leave with a fresh angle on ordinary things',
      'making beats consuming every single time',
      'creativity feels welcoming instead of intimidating',
      'you can go completely off-script and experiment',
      'the quiet studio rhythm feels genuinely therapeutic',
      'small discoveries keep popping up around every shelf',
      'you tap into the fun side of learning something new',
    ],
    whyClosers: {
      any: [
        '— you’ll walk out with a story worth telling.',
        'giving your afternoon a completely different energy.',
        'with zero pressure for it to look museum-ready.',
        '— maybe even with a keepsake to remember the day.',
        'before unwinding over tea nearby.',
        'making it feel way richer than a regular hangout.',
      ],
      solo: [
        'giving you total creative freedom at your own pace.',
        'so you can get pleasantly lost in the process.',
        'turning solo time into genuine flow.',
        'with no one rushing your favourite detail.',
      ],
      friend: [
        'where laughing at your first attempts is half the fun.',
        'making side-by-side making feel effortlessly social.',
        'so you both leave with a shared inside joke.',
        'giving you a memorable upgrade from just grabbing dinner.',
      ],
      group: [
        'turning the whole crew into playful first-time makers.',
        'with guaranteed laughs comparing everyone’s results.',
        'making it an unforgettable group highlight.',
        'so everyone walks away with their own take on the moment.',
      ],
    },
    steps: [
      {
        titles: [
          'First look, no rush', 'Scout the textures', 'Wander the studio edge',
          'Warm up your eyes', 'Arrive curious', 'Take in the details',
          'Pick your inspiration', 'Scan before starting', 'Slow studio entry',
          'Find one standout piece',
        ],
        openers: [
          'Step into {venue} and take a slow lap before jumping in —',
          'Give yourself ten curious minutes at {venue} to',
          'Arrive at {venue} with sleeves rolled up and',
          'Ease into the atmosphere at {venue} and',
          'Walk through {venue} slowly first so you can',
          'Start your creative outing at {venue} by taking a beat to',
          'Before sitting down at {venue}, take a relaxed look around and',
          'Let your eyes adjust to the colours and craft inside {venue} —',
        ],
        middles: [
          'spot the one piece, glaze, or corner that grabs you immediately',
          'notice how light hits the tools, raw materials, or finished pieces',
          'ask the host one quick question about what they love making most',
          'pick a colour palette or shape you want to try echoing today',
          'settle into the spot that feels calmest and most open',
          'challenge yourself to look at materials like a beginner again',
          'soak in the calm energy of a room where people build things',
          'notice a tiny craftsmanship detail you would miss in a photo',
        ],
        closers: [
          'before diving straight into the main event.',
          'to get your creative gears turning.',
          'setting a relaxed, playful mood.',
          'with zero rush to be good immediately.',
          'and keep it open-ended.',
          'letting curiosity lead the afternoon.',
        ],
        photoPrompts: [
          'Snap the tools, materials, or display table before you touch anything.',
          'Capture the artwork or craft texture that caught your eye first.',
          'Take a shot of natural light across the workspace.',
          'Frame an inspiring colour pairing you noticed on arrival.',
          'Shoot the studio doorway or wall signage as a chapter opener.',
          'Capture a close-up of handmade details.',
          'Snap the neat setup waiting right in front of you.',
          'Take a quick candid shot taking it all in.',
        ],
      },
      {
        titles: [
          'Dive in hands-first', 'Play, don’t polish', 'The creative block',
          'Build your own twist', 'Hands-busy hour', 'Make the bold choice',
          'Zero-perfection round', 'Try the wild option', 'Experiment freely',
          'Main making moment',
        ],
        openers: [
          'Now lean fully into the session —',
          'Set your phone aside for the main stretch and',
          'Pick up the materials and enjoy the messy middle:',
          'Give yourself permission to experiment boldly and',
          'Spend the core hour immersed in the space —',
          'Jump right into the hands-on part and',
          'Embrace your inner beginner here and',
          'Focus on the feel of making rather than the result:',
        ],
        middles: [
          'try one unexpected colour, line, or form you’d usually skip',
          'sketch or shape your favourite detail without overthinking it',
          'swap quick tips or encouragement with whoever came along',
          'aim for something full of character instead of "perfect"',
          'stay completely absorbed until you surprise yourself with the outcome',
          'add one tiny personal signature or inside-joke twist',
          'chat lightly with the studio folks about techniques worth trying',
          'compare halfway progress just for the laughs',
        ],
        closers: [
          'and let the hour fly right past.',
          'keeping it light, tactile, and fun.',
          'remembering the joy is in doing it.',
          'with zero grades and maximum charm.',
          'turning an ordinary hour into a real story.',
          'letting the process surprise you.',
        ],
        photoPrompts: [
          'Snap a messy hands-in-action close-up!',
          'Capture your piece halfway through before the finishing touches.',
          'Take a top-down shot of your workspace mid-flow.',
          'Shoot a candid laugh while someone concentrates hard.',
          'Frame the textures, brushstrokes, or clay marks up close.',
          'Capture everyone’s works lined up side by side.',
          'Snap the boldest colour or shape you tried.',
          'Take a proud mid-session checkpoint photo.',
        ],
      },
      {
        titles: [
          'Show & tell wrap-up', 'Name your creation', 'The gallery reveal',
          'Step back & admire', 'Coffee debrief after', 'Save the takeaway',
          'Final studio glance', 'Toast the finished vibe', 'Pack up & stroll',
          'Memory-keeper finish',
        ],
        openers: [
          'Before heading back out,',
          'As you wash up and pack your bag,',
          'Take a proud step back from the table and',
          'Finish the session with a quick celebration —',
          'Wrap up on a joyful note:',
          'Before leaving the studio behind,',
          'Once your hands are clean and things are wrapped,',
          'Give the finished corner one last look and',
        ],
        middles: [
          'give what you made (or loved most) a ridiculously dramatic title',
          'pick your favourite surprise from the afternoon and share why',
          'plan a quick chai, coffee, or snack debrief within walking distance',
          'snap everything together before packing it carefully in a tote',
          'jot down one creative thing you want to try next month',
          'admire how far you got from a totally blank start',
          'thank the hosts and grab any care or pickup instructions',
          'step outside into fresh daylight feeling refreshingly accomplished',
        ],
        closers: [
          'so this afternoon actually sticks in memory.',
          'wrapping it up with warmth and a grin.',
          'keeping that creative spark rolling all week.',
          'and carry the calm focus right into dinner.',
          'for a complete, feel-good outing.',
          'before heading into your next stop.',
        ],
        photoPrompts: [
          'Snap the finished piece (or your favourite gallery highlight).',
          'Take a proud holding-it-up shot in natural light.',
          'Capture the side-by-side results with your friend or group.',
          'Shoot one smiling doorway exit photo.',
          'Frame your favourite takeaway detail before packing up.',
          'Take a golden-hour street shot right outside the studio.',
          'Capture hands showing off the creative mess or finished charm.',
          'Snap the final group shot with your creations.',
        ],
      },
    ],
    packingCore: ['Water bottle', 'Charged phone', 'UPI / card'],
    packingBonus: ['Hair tie', 'Washable sleeves or casual top', 'Light canvas tote', 'Pocket notebook', 'Wet wipes', 'Small pen'],
  },

  dessert: {
    titles: {
      adjectives: [
        'Indulgent', 'Sweet', 'Playful', 'Fresh-baked', 'Sugar-dusted', 'Treat-yourself',
        'Velvety', 'Warm', 'Golden', 'Crumbly', 'Decadent', 'Pocket-sized',
        'Cheeky', 'Flaky', 'Joyful', 'Late-day',
      ],
      nouns: [
        'tasting stop', 'dessert detour', 'sweet run', 'bake crawl', 'sugar pause',
        'treat mission', 'flavour test', 'pastry hunt', 'sweet escape', 'bite-by-bite stop',
        'counter raid', 'craving fix',
      ],
      actions: [
        'Split two signatures', 'Compare bold flavours', 'Chase fresh bakes', 'Follow the sweet tooth',
        'Rate the best bite', 'Order the wild card', 'Treat yourself properly', 'Sample the counter',
        'Pick a warm slice', 'Share a box', 'Taste-test the classics', 'Reward the week',
      ],
      pairings: [
        'crisp edges', 'slow bites', 'playful ratings', 'cold scoops', 'flaky layers',
        'coffee sips', 'sugar smiles', 'warm glaze', 'sweet debates', 'zero guilt',
      ],
      timeHooks: [
        'Afternoon', 'Post-dinner', 'Treat-yourself', 'Rainy-evening', 'Golden-hour',
        'Weekend', 'Mid-week', 'Just-because', 'Sweet-hour', 'Late-afternoon',
      ],
    },
    whyOpeners: [
      'When only something properly sweet will do,',
      'A tiny joy-bomb of a stop where',
      'Built for shameless treat-yourself energy because',
      'An instant mood-lifter where',
      'Turns an ordinary errand run into a playful tasting because',
      'A crowd-pleasing sugar detour where',
      'Zero heavy planning needed — here',
      'A warm, tempting display counter means',
      'If dessert deserves to be the main event,',
      'A delightfully indulgent pause where',
      'Smells incredible the second you walk in and',
      'The easiest way to brighten a slow day because',
    ],
    whyMiddles: [
      'every bite practically begs to be compared and scored',
      'pairing one classic with a wild card keeps it fun',
      'fresh bakes and bold textures steal the spotlight',
      'splitting a couple of plates lets you try twice as much',
      'the first forkful makes the whole week melt away',
      'you get all the joy of a celebration in under an hour',
      'sweet cravings finally meet their match',
      'even picky eaters find a clear favourite fast',
      'the vibe stays breezy, warm, and delightfully casual',
      'one shared box turns into a lively mini debate',
      'there is zero rush to finish the last crumb',
      'golden-hour strolls pair effortlessly right afterward',
    ],
    whyClosers: {
      any: [
        'before taking a breezy walk down the block.',
        '— don’t be surprised if you plan your next visit.',
        'with zero guilt and maximum delight.',
        'making it the sweetest hour of the week.',
        'paired with a quick iced drink or plain water.',
        'leaving everyone smiling on the way out.',
      ],
      solo: [
        'giving yourself a tiny, well-earned main-character reward.',
        'so you never have to share the best bite.',
        'turning a quiet solo break into pure comfort.',
        'with a favourite window seat all to yourself.',
      ],
      friend: [
        'so you can trade bites and argue which one wins.',
        'giving you two an instantly fun rating game.',
        'because dessert tastes twice as good split in half.',
        'making even a short catch-up feel festive.',
      ],
      group: [
        'so the table can order half the display and sample everything.',
        'turning dessert into a hilarious blind taste-test.',
        'with guaranteed debates over the #1 pick.',
        'making it an instant win for the whole crew.',
      ],
    },
    steps: [
      {
        titles: [
          'Window-shop the counter', 'Scout the fresh batch', 'First whiff & scan',
          'Pick the wild card', 'Menu game plan', 'Spot the bestseller',
          'Eye the specials', 'Line up the contenders', 'Ask what’s warm',
          'Start at the glass case',
        ],
        openers: [
          'Walk into {venue} and give the glass display a proper look first —',
          'Skip ordering in a hurry at {venue}; instead',
          'Start at the counter of {venue} and',
          'Take in the aroma as you step into {venue} and',
          'Play smart right from the start at {venue}:',
          'Line up your picks slowly at {venue} —',
          'Check the fresh tray at {venue} and',
          'Ask the staff what came out most recently at {venue}, then',
        ],
        middles: [
          'choose one timeless comfort pick and one surprising wild card',
          'look for crisp edges, glossy glazes, or seasonal fruit specials',
          'skip the safest option you’ve already had ten times before',
          'spot the treat that looks impossible to recreate at home',
          'pair something rich and dense with something light or citrusy',
          'pick a drink that balances sweetness rather than doubling it',
          'let curiosity override your usual autopilot order',
          'assemble a mini flight if you’re splitting across the table',
        ],
        closers: [
          'for the ultimate contrast.',
          'so every bite feels distinct.',
          'before claiming your seat.',
          'setting up a proper taste test.',
          'keeping the order playful and bold.',
          'so nothing feels predictable.',
        ],
        photoPrompts: [
          'Snap the glowing pastry or dessert case while it’s piled full.',
          'Capture the menu board or special flavour of the day.',
          'Take a close-up of glistening toppings or flaky layers.',
          'Frame the neat little counter setup.',
          'Shoot your hands receiving the plate or box.',
          'Capture the warm café or bakery aesthetic.',
          'Snap the hardest-choice moment pointing at two contenders.',
          'Take a crisp teaser shot right before sitting down.',
        ],
      },
      {
        titles: [
          'The blind taste vote', 'First-bite verdict', 'Score out of ten',
          'Sweet showdown', 'Forks ready', 'Compare & trade',
          'Slow savour round', 'Crown the winner', 'Texture check',
          'The tasting game',
        ],
        openers: [
          'Once the plates land,',
          'Before diving all the way in,',
          'Take your first slow bites and',
          'Turn the table into a fun judging panel:',
          'Pause for two seconds to admire it, then',
          'Keep it delightfully unhurried —',
          'Grab your spoons together and',
          'Trade halves right away and',
        ],
        middles: [
          'score each treat on crunch, richness, sweetness, and surprise factor',
          'predict which one will win before the very first bite — then check if you’re right',
          'decide which flavour earns a guaranteed comeback trip',
          'take alternating bites between the rich pick and the lighter one',
          'spot the hidden note — sea salt, citrus zest, espresso, or toasted nut',
          'rank the picks from 1st to last with zero diplomacy allowed',
          'give the winning dessert a dramatic nickname for Memory Lane',
          'savour the texture instead of finishing in ninety seconds',
        ],
        closers: [
          'and laugh over any split verdicts.',
          'turning a quick bite into a mini event.',
          'keeping the whole mood upbeat and cheeky.',
          'until the plates are spotless.',
          'before deciding on a takeaway box.',
          'making it genuinely memorable.',
        ],
        photoPrompts: [
          'Take a crisp overhead table shot before the very first bite!',
          'Capture the cross-section cut or gooey pull.',
          'Snap a fork-in-action close-up.',
          'Shoot reactions right after the wild-card bite.',
          'Frame the empty plates as proof of victory.',
          'Capture your drinks lined up beside the desserts.',
          'Take a warm candid laughing shot over the table.',
          'Snap the winning pick held up like a tiny trophy.',
        ],
      },
      {
        titles: [
          'Walk off the sugar', 'Pack one for later', 'Breezy cool-down',
          'Stroll the block', 'Takeaway check', 'Street-side finish',
          'Golden-hour walk', 'Window-shop wrap', 'Sweet-note exit',
          'Final block roam',
        ],
        openers: [
          'After the last crumb,',
          'Drink a good glass of water and',
          'If you’re torn on a third flavour, grab a box to go and',
          'Step back out onto the street and',
          'Extend the outing effortlessly —',
          'Leave the sugar-high humming and',
          'Wrap up the sweet stop gently:',
          'Before ordering a cab home,',
        ],
        middles: [
          'take a relaxed ten-minute walk down the surrounding lane',
          'peek into two cool storefronts, book racks, or shaded corners nearby',
          'vote on the best dessert neighbourhood you’ve tried so far',
          'sip cold water to reset your palate cleanly',
          'save your winning flavour rating in a quick memory note',
          'catch the breeze while deciding the next spontaneous detour',
          'pick up a tiny treat to surprise someone back home',
          'drift toward the prettiest tree-lined stretch nearby',
        ],
        closers: [
          'for a balanced, feel-good close.',
          'keeping the energy light right into the evening.',
          'turning a 30-minute stop into a real outing.',
          'with zero food coma.',
          'finishing on a genuinely joyful note.',
          'already smiling about round two.',
        ],
        photoPrompts: [
          'Snap the takeaway box tucked in hand outside.',
          'Take a sunny or golden-hour street shot right after leaving.',
          'Capture a cool storefront or mural you passed on the walk.',
          'Shoot a happy post-dessert selfie.',
          'Frame the doorway sign so you remember the winner.',
          'Capture the lane outside glowing warmly.',
          'Take a quick sky shot as the sugar walk winds down.',
          'Snap your final verdict moment on the sidewalk.',
        ],
      },
    ],
    packingCore: ['Water bottle', 'UPI / card', 'Charged phone'],
    packingBonus: ['Wet wipes', 'Pocket tissues', 'Light appetite', 'Canvas tote (for takeaway)', 'Lip balm', 'Sunglasses'],
  },

  coffee: {
    titles: {
      adjectives: [
        'Slow', 'Sunlit', 'Warm', 'Aromatic', 'Unhurried', 'Cozy', 'Corner-table',
        'Crisp', 'Mellow', 'Small-batch', 'Quiet', 'Tucked-away', 'Easygoing',
        'Golden', 'Restorative', 'Pour-over',
      ],
      nouns: [
        'coffee pause', 'brew stop', 'cup & catch-up', 'café hour', 'ritual',
        'pour-over break', 'roastery visit', 'window-seat hour', 'sip & chat',
        'morning reset', 'afternoon brew', 'quiet huddle',
      ],
      actions: [
        'Order something new', 'Claim the window seat', 'Talk without rushing',
        'Try a seasonal brew', 'Unplug over coffee', 'Catch up properly',
        'Savour the first sip', 'Slow down the clock', 'Find your new local',
        'Trade stories over cups', 'Sip & sketch', 'Reset over espresso',
      ],
      pairings: [
        'warm bakes', 'good conversation', 'soft light', 'honest chats', 'fresh grounds',
        'quiet corners', 'flaky croissants', 'slow playlists', 'easy laughs', 'calm energy',
      ],
      timeHooks: [
        'Morning', 'Late-afternoon', 'Slow-day', 'Rainy-hour', 'Post-lunch',
        'Mid-week', 'Weekend', 'Soft-light', 'Unhurried', 'Reset-hour',
      ],
    },
    whyOpeners: [
      'Warm light, honest brews, and',
      'The kind of easygoing café corner where',
      'When you want zero friction and great cups,',
      'A calm pocket away from busy traffic where',
      'Built for real conversation because',
      'Swap the rushed takeaway lid for a real mug — here',
      'A comforting, sunlit rhythm where',
      'Made for lingering a little longer because',
      'A dependable mood-setter where',
      'Step in for the roast and stay because',
      'One of those welcoming tables where',
      'Effortlessly cozy from the first sip because',
    ],
    whyMiddles: [
      'nobody hurries you to clear the table',
      'a seasonal drink shakes up your usual caffeine habit',
      'the soundtrack stays soft enough to actually hear each other',
      'warm pastries and crisp brews make an easy pair',
      'soft daylight turns a simple hour into a proper ritual',
      'you can switch easily between quiet focus and deep talk',
      'every detail feels thoughtfully put together',
      'freshly ground aroma takes over the moment the door opens',
      'it hits that sweet spot between lively and peaceful',
      'good seating makes it painless to stay for round two',
      'one tiny brew upgrade feels like a small luxury',
      'time slows right down once the first cup arrives',
    ],
    whyClosers: {
      any: [
        'followed by a gentle ten-minute lane stroll.',
        '— leaving you feeling pleasantly reset.',
        'turning a simple break into a keeper memory.',
        'without spending a whole afternoon commuting.',
        'giving your day a noticeably warmer middle.',
        'with zero stress and great energy.',
      ],
      solo: [
        'perfect with a book, notebook, or calm daydream.',
        'making solo café time feel genuinely grounding.',
        'giving you quiet space to think clearly.',
        'where sitting alone feels completely effortless.',
      ],
      friend: [
        'inviting the kind of catch-up that jumps past small talk.',
        'giving you two an unhurried table to really talk.',
        'making it easy to stay for one more cup.',
        'with just the right hum for honest conversation.',
      ],
      group: [
        'giving everyone their pick from bold brews to sweet bakes.',
        'an easy home base to trade stories and plan what’s next.',
        'keeping the whole crew relaxed and chatting freely.',
        'with enough room to pull up chairs and linger.',
      ],
    },
    steps: [
      {
        titles: [
          'Win the best seat', 'Settle by the light', 'Pick your corner',
          'Take in the aroma', 'Find the quiet edge', 'Unpack slowly',
          'Check the terrace', 'Window-table mission', 'Pause at the door',
          'Claim your nook',
        ],
        openers: [
          'When you get to {venue}, scan the room for ten seconds and',
          'Arrive at {venue} slightly unhurried so you can',
          'Skip the first empty chair at {venue} —',
          'Step into {venue}, catch the roast aroma, and',
          'Claim your base at {venue} first:',
          'Walk past the loudest corner at {venue} and',
          'Set the tone the second you walk into {venue}:',
          'Let your shoulders drop as you enter {venue} and',
        ],
        middles: [
          'grab a seat near natural window light, greenery, or the terrace',
          'pick a table where conversation flows easily without echoing',
          'flip phones face-down for the first twenty minutes',
          'notice the playlist, mug style, and lighting rhythm',
          'set out a notebook or book if you’re riding solo',
          'pick a comfortable bench where you’d happily sit for an hour',
          'check whether the breeze outside beats the indoor AC today',
          'take a beat to enjoy doing absolutely nothing urgent',
        ],
        closers: [
          'before heading up to order.',
          'so the mood feels instantly calm.',
          'making the spot truly yours for the hour.',
          'keeping the start super relaxed.',
          'setting up an effortless catch-up.',
          'to let the day slow down properly.',
        ],
        photoPrompts: [
          'Snap soft light landing on your table or window corner.',
          'Capture the espresso bar or pour-over setup in action.',
          'Take a warm shot of the café interior aesthetic.',
          'Frame the cups, shelves, or plants beside your seat.',
          'Shoot the calm doorway greeting as you walked in.',
          'Capture steam rising or sunlight through glassware.',
          'Snap the chalkboard or seasonal specials menu.',
          'Take a cozy seated view photo before ordering.',
        ],
      },
      {
        titles: [
          'Break your usual order', 'The seasonal pour', 'One wild drink',
          'Order like a regular', 'Pair cup & crumb', 'Slow-sip round',
          'Deep-talk stretch', 'Taste the notes', 'Barista’s pick',
          'House-special moment',
        ],
        openers: [
          'Ask the barista for their personal favourite today and',
          'Resist ordering your exact Tuesday standby — instead',
          'Once your cups arrive, slow right down and',
          'Pair a standout drink with something warm from the counter and',
          'Treat this cup as the anchor of the hour:',
          'Skip gulping it down while distracted —',
          'Give the menu an adventurous read and',
          'Go slightly off-autopilot with your order and',
        ],
        middles: [
          'try a single-origin pour-over, cold brew tonic, or house signature',
          'split a flaky bake or savoury toast to share alongside it',
          'ask one genuinely good question instead of "how’s work?"',
          'spot a tasting note in the drink — chocolate, nutty, floral, or bright',
          'sketch three loose ideas or reset your to-do list calmly',
          'stay completely present through the warm first half of the cup',
          'compare what surprised you most about the flavour',
          'name one small thing you’re quietly looking forward to this month',
        ],
        closers: [
          'letting the hour stretch comfortably.',
          'so the break actually restores you.',
          'keeping the conversation warm and honest.',
          'making even a mid-week café stop feel special.',
          'with zero hurry to drain the glass.',
          'for a genuine reset.',
        ],
        photoPrompts: [
          'Take an overhead shot of the cup, latte art, and plate together.',
          'Capture the morning/afternoon glow hitting your glass.',
          'Snap a candid mid-laugh conversation moment.',
          'Shoot a crisp close-up of foam, ice swirl, or flaky pastry.',
          'Frame your notebook, book, or sunglasses beside the mug.',
          'Capture a quick cheers over coffee cups.',
          'Take a warm portrait in the window light.',
          'Snap the rich colours of the drink from table height.',
        ],
      },
      {
        titles: [
          'Ten-minute lane walk', 'Explore the next block', 'Outdoor finish',
          'Post-cup wander', 'Side-street curiosity', 'Wrap on foot',
          'Breezy sign-off', 'Stretch & stroll', 'Leave the long way',
          'Block-around closer',
        ],
        openers: [
          'When the mugs are empty,',
          'Rather than darting straight to your ride,',
          'Step outside with refreshed energy and',
          'Close out your café hour with a tiny bonus:',
          'Give yourself a calm ten-minute buffer afterward and',
          'Stand up, stretch gently, and',
          'Finish the outing on foot —',
          'As you leave the café hum behind,',
        ],
        middles: [
          'wander one leafy side street you haven’t walked down yet',
          'window-shop a quirky boutique, plant stand, or corner bakery nearby',
          'catch a patch of shade or sky before diving back into traffic',
          'spot one cool mural, gate, or balcony garden on the block',
          'snap a quick mental pin if you want to bring someone back here',
          'trade your quick verdict on whether this beats your old go-to spot',
          'enjoy the gentle caffeine boost while walking at an easy rhythm',
          'pick a mini plan to look forward to next weekend',
        ],
        closers: [
          'for a light, unhurried ending.',
          'carrying that calm buzz right home.',
          'making a quick cup feel like a full outing.',
          'without slamming straight back into rush mode.',
          'sealing a genuinely good break.',
          'leaving you clear-headed and smiling.',
        ],
        photoPrompts: [
          'Snap a cool storefront, painted gate, or doorway down the lane.',
          'Take a sunlit street photo as you step out.',
          'Capture a leafy canopy or street tree right outside.',
          'Shoot a smiling post-coffee selfie on the walk.',
          'Frame a mural or unexpected street detail you spotted.',
          'Take a café façade shot so you remember the spot.',
          'Capture the afternoon light across the pavement.',
          'Snap one final parting frame before heading back.',
        ],
      },
    ],
    packingCore: ['Water bottle', 'UPI / card', 'Charged phone'],
    packingBonus: ['Light notebook or pen', 'Book you’re reading', 'Sunglasses', 'Earphones', 'Light layer (for AC)', 'Tissues'],
  },

  culture: {
    titles: {
      adjectives: [
        'Curious', 'Story-filled', 'Unhurried', 'Tucked-away', 'Timeless', 'Nostalgic',
        'Treasure-hunt', 'Local', 'Hidden', 'Offbeat', 'Charming', 'Serendipitous',
        'Wandering', 'Thoughtful', 'Analog', 'Characterful',
      ],
      nouns: [
        'browsing hour', 'discovery walk', 'aisle roam', 'gem hunt', 'detour',
        'afternoon wander', 'story stop', 'slow browse', 'curiosity loop', 'chapter',
        'find-hunting stop', 'cultural pocket',
      ],
      actions: [
        'Hunt for a hidden gem', 'Browse without a list', 'Chase happy accidents',
        'Pick one unexpected find', 'Explore aisle by aisle', 'Discover something rare',
        'Go fully analog', 'Trade surprises', 'Wander with no rush', 'Find a new favourite',
        'Dig through the shelves', 'Follow what catches your eye',
      ],
      pairings: [
        'old stories', 'quiet aisles', 'quirky finds', 'fresh perspective', 'warm nostalgia',
        'handpicked picks', 'slow discovery', 'surprise corners', 'good reads', 'local lore',
      ],
      timeHooks: [
        'Afternoon', 'Weekend', 'Analog', 'Curious', 'Rainy-day',
        'Midday', 'Unhurried', 'Off-screen', 'Slow-roam', 'Discovery',
      ],
    },
    whyOpeners: [
      'A delightfully analog pocket where',
      'Built for pure serendipity because',
      'One of those character-packed corners where',
      'Forget algorithmic feeds for an hour — here',
      'Full of small surprises around every shelf because',
      'A charming detour for curious minds where',
      'Low-cost, high-charm wandering where',
      'No strict itinerary required — just step in where',
      'An instant spark of nostalgia and discovery where',
      'Ideal when you want to stumble onto something unexpected because',
      'A warmly textured local gem where',
      'Feels like finding a secret bookmark in the city because',
    ],
    whyMiddles: [
      'browsing beats buying every single time',
      'you stumble onto stories you never knew to search for',
      'every aisle rewards moving a little slower',
      'finding one weird or wonderful item makes the whole trip',
      'real shelves spark way better ideas than a scroll bar',
      'you end up trading cool recommendations effortlessly',
      'the atmosphere feels deeply grounded and human',
      'there’s always a quiet corner hiding a real gem',
      'curiosity naturally stretches forty minutes into a great hour',
      'everything feels curated by real people with real taste',
      'you notice textures, typography, and craft up close',
      'it brings back that childlike treasure-hunt feeling',
    ],
    whyClosers: {
      any: [
        'before stepping out for a quick tea nearby.',
        'giving your afternoon a completely different flavour.',
        '— leaving you with at least one fresh curiosity.',
        'turning an unplanned hour into a keeper memory.',
        'with zero pressure to spend big.',
        '— plus a great story to share later.',
      ],
      solo: [
        'giving you total freedom to linger on whichever aisle grabs you.',
        'making solo wandering feel like an adventure.',
        'so nobody pulls you away from the good shelf.',
        'leaving you happily inspired on your own clock.',
      ],
      friend: [
        'turning browsing into a fun show-and-tell challenge.',
        'so you can swap surprising finds across the aisle.',
        'where picking something for each other is pure gold.',
        'giving you two plenty of fun tangents to talk about.',
      ],
      group: [
        'so everyone splits off and reunites with their weirdest find.',
        'making it an unexpectedly playful mini scavenger hunt.',
        'with something intriguing for every personality in the crew.',
        'and guaranteed laughs during the big reveal outside.',
      ],
    },
    steps: [
      {
        titles: [
          'The discovery challenge', 'Set a playful rule', 'Wander without a map',
          'Start in the back corner', 'Go off the beaten aisle', 'Treasure-hunt start',
          'First lap, eyes wide', 'Spot the unexpected', 'Analog warm-up',
          'Pick a theme to hunt',
        ],
        openers: [
          'Walk into {venue} with one fun ground rule —',
          'Before heading straight to the obvious section at {venue},',
          'Give yourself a playful mission inside {venue}:',
          'Step into {venue} and let serendipity drive —',
          'Skip browsing on autopilot at {venue}; instead',
          'Take a slow first pass through {venue} and',
          'Begin with a tiny treasure-hunt twist at {venue}:',
          'Put away your shopping list at {venue} and',
        ],
        middles: [
          'hunt for one item you’ve never heard of before today',
          'start at the far back shelf and work your way forward',
          'look purely for covers, designs, or objects that make you smile',
          'challenge yourself to find something older than you or brand-new local',
          'pick a colour and notice every interesting thing in that shade',
          'follow whichever display looks lovingly hand-picked',
          'keep your phone tucked away so your eyes catch the tiny gems',
          'notice a piece of local craft or storytelling you didn’t expect',
        ],
        closers: [
          'with zero rush to leave.',
          'just to wake up your curiosity.',
          'setting up a really fun hour.',
          'turning browsing into a mini adventure.',
          'keeping it playful and light.',
          'and see where it takes you.',
        ],
        photoPrompts: [
          'Snap an atmospheric shot down the best aisle or shelf.',
          'Capture a vintage detail, cover, or handwritten tag.',
          'Take a photo of the first quirky thing that caught your eye.',
          'Frame the warm textures lining the display.',
          'Shoot the entrance view to mark the start of the hunt.',
          'Capture a stack or rack full of character.',
          'Snap a tiny detail only a slow browser would spot.',
          'Take a candid shot mid-browse.',
        ],
      },
      {
        titles: [
          'Lock in your personal gem', 'The show-and-tell pick', 'Read the first page',
          'Choose one keeper', 'Deep browse stretch', 'Sample & compare',
          'Trade recommendations', 'Pick for someone else', 'Follow the rabbit hole',
          'The highlight aisle',
        ],
        openers: [
          'Take the middle stretch completely unhurried:',
          'Once something really pulls you in,',
          'Spend the next half-hour going deep on your favourites —',
          'Narrow down your discoveries right now:',
          'Slow down around the coolest section and',
          'Turn curiosity into a mini ritual:',
          'Give your favourite corner proper attention —',
          'Play curator for twenty minutes and',
        ],
        middles: [
          'read the first two pages, inspect the craftsmanship, or chat with the owner',
          'choose the single thing you’d genuinely recommend to a close friend',
          'pick out one surprise item that fits your friend’s personality (even just to show them)',
          'follow a mini tangent into a section you normally walk right past',
          'notice what story or maker sits behind the item in your hands',
          'compare two totally contrasting finds and decide which wins',
          'snap a mental note (or photo) of anything you want to come back for',
          'enjoy getting happily absorbed in something real and physical',
        ],
        closers: [
          'without feeling pushed to buy a cartload.',
          'letting the pace stay gently unhurried.',
          'turning a quick stop into real inspiration.',
          'keeping it personal and thoughtful.',
          'for the best kind of off-screen hour.',
          'and enjoy the quiet buzz of discovery.',
        ],
        photoPrompts: [
          'Take a close-up of your top find of the day.',
          'Capture a great line, cover art, or craft pattern up close.',
          'Snap two contrasting picks side by side.',
          'Shoot a candid photo deep in thought over a shelf.',
          'Frame your favourite quirky corner inside the space.',
          'Capture a warm shot of something held in your hand.',
          'Take a picture of a recommendation you want to remember.',
          'Snap the owner’s coolest curated display.',
        ],
      },
      {
        titles: [
          'Big reveal outside', 'Tea & show-and-tell', 'Step back into daylight',
          'Swap your stories', 'Walk the adjacent lane', 'Carry the find out',
          'Debrief nearby', 'Wrap with a mini stroll', 'Outside verdict',
          'Share the spark',
        ],
        openers: [
          'Step back out onto the street and',
          'Wrap up the roam with a quick reveal:',
          'Take your newfound inspiration outside and',
          'Before hopping straight back into transit,',
          'End the outing with a little fresh air —',
          'Bring the treasure-hunt energy to a close:',
          'Tuck away any purchases in your tote and',
          'Pause for five minutes right outside the door and',
        ],
        middles: [
          'reveal your #1 pick (even if you didn’t buy it) and why it won',
          'grab a quick tea, lime soda, or coffee just down the lane',
          'stroll past the neighbouring storefronts to keep exploring on foot',
          'swap one unexpected fact or idea you bumped into inside',
          'snap a photo of what you came out with in natural daylight',
          'jot down the shop name so you never lose track of it',
          'decide what mini rabbit hole you want to explore next weekend',
          'enjoy how refreshed your head feels after an hour off-screen',
        ],
        closers: [
          'for a warm, story-filled finish.',
          'wrapping the outing effortlessly.',
          'making a small local gem feel unforgettable.',
          'keeping curiosity high all evening.',
          'with zero rush and great memories.',
          'before heading into the rest of your day.',
        ],
        photoPrompts: [
          'Snap a proud shot holding your find outside.',
          'Take a daylight storefront shot to remember the gem.',
          'Capture a quick sidewalk reveal with friends.',
          'Shoot a post-browse tea or coffee in hand.',
          'Frame your canvas tote peeking out with the new find.',
          'Capture a cool lane detail nearby.',
          'Take a happy sign-off selfie in natural light.',
          'Snap your final Memory Lane wrap shot.',
        ],
      },
    ],
    packingCore: ['UPI / card or small cash', 'Water bottle', 'Charged phone'],
    packingBonus: ['Foldable canvas tote', 'Comfortable walking shoes', 'Pocket notebook', 'Sunglasses', 'Earphones', 'Small sling bag'],
  },

  nightlife: {
    titles: {
      adjectives: [
        'Warm-lit', 'Electric', 'Lively', 'Golden', 'Unwind', 'Groove-filled',
        'Buzzing', 'Easygoing', 'Late-evening', 'Atmospheric', 'Sparkling', 'Smooth',
        'Playful', 'Glowing', 'Sociable', 'After-hours',
      ],
      nouns: [
        'evening out', 'unwind', 'nightcap', 'table session', 'hangout',
        'playlist hour', 'catch-up', 'wind-down', 'music night', 'warm-light stop',
        'toast', 'night loop',
      ],
      actions: [
        'Raise a glass', 'Shake off the week', 'Claim the best booth', 'Share great plates',
        'Catch the evening vibe', 'Trade big laughs', 'Follow the music', 'Close out the day',
        'Toast the weekend', 'Try a signature pour', 'Soak in the glow', 'Stay for one more track',
      ],
      pairings: [
        'good tunes', 'shared bites', 'warm glow', 'big laughs', 'house pours',
        'easy beats', 'great company', 'zero rush', 'sparkling sips', 'bright stories',
      ],
      timeHooks: [
        'Evening', 'After-work', 'Friday-style', 'Golden-to-blue', 'Night-out',
        'Weekend', 'Blue-hour', 'Late', 'Candlelit', 'Post-sunset',
      ],
    },
    whyOpeners: [
      'Warm glow, good energy, and',
      'An effortless after-hours hangout where',
      'Right when the week begs for a proper exhale,',
      'Designed for lively evenings where',
      'A magnetic spot after dark where',
      'Whether it’s a quick toast or a full night out,',
      'Atmospheric without feeling stiff — here',
      'Steps up a plain evening immediately because',
      'Good lighting and even better rhythm mean',
      'A crowd-pleasing evening hub where',
      'Easygoing buzz from the moment you sit down because',
      'The kind of table that makes everyone stay a little later because',
    ],
    whyMiddles: [
      'the lighting softens and the whole week falls away',
      'house pours and shareable plates keep the table lively',
      'you can actually enjoy the music without losing your voice',
      'everyone finds a drink or mocktail worth talking about',
      'shared snacks turn strangers-to-the-menu into instant fans',
      'the pace naturally builds from relaxed chat to big laughs',
      'there’s a buzz in the air that feels genuinely celebratory',
      'good sound and warm decor do the heavy lifting',
      'conversations stretch effortlessly past the first round',
      'small details give it way more soul than a generic lounge',
      'it feels equally fun for celebrating or just catching up',
      'even a spontaneous mid-week drop-in feels like a mini occasion',
    ],
    whyClosers: {
      any: [
        'leaving everyone buzzing in the best way.',
        '— with a smooth cab ride home waiting at the end.',
        'turning an ordinary evening into a proper highlight.',
        'with great memories sealed before midnight.',
        'making it an easy repeat favourite.',
        '— closing the day on a warm note.',
      ],
      solo: [
        'with a great bar seat, crisp sip, and zero awkwardness.',
        'giving you an atmospheric solo wind-down.',
        'so you can soak in the soundtrack at your own rhythm.',
        'with a cool vantage point to unwind cleanly.',
      ],
      friend: [
        'giving you both a glowing table and zero distractions.',
        'for the kind of honest evening catch-up that flies by.',
        'with easy cheers and shared plates made for two.',
        'making a regular night feel instantly upgraded.',
      ],
      group: [
        'with the whole table clinking glasses and trading stories.',
        'an easy anchor spot for the entire crew to show up and relax.',
        'keeping every vibe covered from mocktails to bold pours.',
        'delivering guaranteed laughs and a great group photo.',
      ],
    },
    steps: [
      {
        titles: [
          'Land the golden table', 'Arrive ahead of peak', 'Claim the sweet spot',
          'Pick the sound zone', 'Early-glow entry', 'Scope the seating',
          'Grab the right corner', 'Set the evening anchor', 'Check the terrace',
          'Find the vibe zone',
        ],
        openers: [
          'Arrive at {venue} a touch early so you can',
          'Walk into {venue} with your shoulders down and',
          'Scope the room at {venue} before sitting —',
          'Beat the loudest rush at {venue} and',
          'Set the night up right at {venue}:',
          'Feel out the acoustic sweet spot inside {venue} and',
          'Start smooth at {venue} and',
          'Take a quick glance across the lighting at {venue} and',
        ],
        middles: [
          'grab a booth or terrace spot where you can hear each other clearly',
          'pick seating with warm lighting and a cool view of the stage or bar',
          'order a round of chilled water alongside your first menu glance',
          'let everyone shed their commute mood before ordering round one',
          'check if the outdoor air feels better than staying inside',
          'spot the signature corner or music setup that defines the room',
          'keep coats and bags tucked easily so the table stays comfy',
          'notice the evening shift from daylight hustle to mellow glow',
        ],
        closers: [
          'to anchor the whole night cleanly.',
          'making the rest of the evening effortless.',
          'so the conversation stays easy all night.',
          'keeping the energy warm from minute one.',
          'with zero cramped elbows.',
          'setting up a great round one.',
        ],
        photoPrompts: [
          'Snap the glowing lights, stage, or bar corner right on arrival.',
          'Capture the warm evening atmosphere before the crowd peaks.',
          'Take a moody wide shot from your booth or terrace.',
          'Frame the glassware or neon reflection catching the light.',
          'Shoot the venue signage as your night kicks off.',
          'Capture a quick sunset-to-blue-hour glimpse if outdoors.',
          'Snap the menu or evening specials card.',
          'Take a crisp early-evening check-in shot.',
        ],
      },
      {
        titles: [
          'Share plates & signatures', 'House-pour showdown', 'Order for the table',
          'Toast the highlight', 'Round-one adventure', 'Sip & pass around',
          'The flavour pairing', 'Try the wild mocktail', 'Savour the groove',
          'Mid-night magic',
        ],
        openers: [
          'Once everyone’s settled,',
          'Skip playing it safe with the drinks list —',
          'Ask the server what they genuinely order off-shift and',
          'Turn the middle stretch into the best part of the week:',
          'Keep the table flowing effortlessly —',
          'Pair great pours with shared bites:',
          'Let the soundtrack carry the room while you',
          'Lean into the warm buzz and',
        ],
        middles: [
          'order one bold signature cocktail or craft mocktail plus two plates to share',
          'toast the biggest tiny win everyone had this week',
          'swap quick sips (or picks) to vote on the standout drink of the night',
          'try a spice-forward or smoky bar snack you wouldn’t make at home',
          'play a two-minute "best song of the year" or dream-trip debate',
          'alternate with water so the energy stays fresh and bright',
          'pick a track playing in the room and Shazam-save your favourite discovery',
          'stretch out the conversation instead of racing through the bill',
        ],
        closers: [
          'letting the laughs do the rest.',
          'keeping the vibe warm and unhurried.',
          'making the table genuinely come alive.',
          'so everyone leaves feeling spoiled.',
          'for a standout night out.',
          'turning dinner drinks into a real memory.',
        ],
        photoPrompts: [
          'Snap a warm cheers shot with glasses lit from behind.',
          'Capture the shared plates glowing under the evening lamps.',
          'Take a candid mid-laugh table photo.',
          'Shoot a close-up of the coolest garnish or craft glass.',
          'Frame the table spread while it looks generous.',
          'Capture the musician, vinyl spin, or warm backdrop.',
          'Take a relaxed portrait in the soft evening light.',
          'Snap a joyful toast boomerang-style still.',
        ],
      },
      {
        titles: [
          'Highlight round wrap', 'Final song sign-off', 'Smooth ride home',
          'Close with a grin', 'Late-breeze exit', 'Last-round verdict',
          'Group snap outside', 'Safe-home finish', 'One last laugh',
          'Golden curtain call',
        ],
        openers: [
          'Before calling the cab,',
          'As the final round winds down,',
          'Give the night a proper curtain call:',
          'Wrap up smoothly while the energy is still high —',
          'Right before splitting the bill,',
          'Step out into the cooler night air and',
          'Before everyone heads their own way,',
          'Finish strong without letting it drag past peak:',
        ],
        middles: [
          'go around the table naming the funniest moment or best bite of the night',
          'grab one crisp photo together while everyone is smiling',
          'pre-book your ride home comfortably from inside before stepping out',
          'save that favourite song or drink name in your Memory Lane note',
          'agree on a loose date or vibe for the next hangout',
          'catch five minutes of cool breeze on the pavement while chatting',
          'pick one snack stop or glass of water if anyone wants to cool down',
          'double-check everyone’s phones, IDs, and keys before waving off',
        ],
        closers: [
          'ending the evening on a high note.',
          'making it feel properly rounded off.',
          'so you wake up glad you went out.',
          'with everyone getting home safe and smiling.',
          'sealing an effortless night out.',
          'and warm memories for the morning.',
        ],
        photoPrompts: [
          'Take one happy group or duo photo before heading home!',
          'Capture the sparkling street outside after stepping out.',
          'Snap a smiling doorway exit shot in the warm light.',
          'Shoot a quick reflection or city-glow night frame.',
          'Frame everyone waiting together under the lights.',
          'Capture the last cheers glass or dessert bite.',
          'Take a cheerful parting selfie.',
          'Snap the venue glow one final time over your shoulder.',
        ],
      },
    ],
    packingCore: ['Valid photo ID', 'UPI / card', 'Charged phone'],
    packingBonus: ['Light jacket or layer', 'Pre-booked cab option', 'Water bottle', 'Mint or gum', 'Power bank', 'Tissues'],
  },

  meal: {
    titles: {
      adjectives: [
        'Hearty', 'Comforting', 'Flavour-packed', 'Memorable', 'Feast-worthy', 'Warm',
        'Savoury', 'Generous', 'Craving-solving', 'Soul-warming', 'Table-filling', 'Bold',
        'Proper', 'Unhurried', 'Spice-bright', 'Shareable',
      ],
      nouns: [
        'meal out', 'feast', 'table spread', 'food run', 'dinner plan', 'lunch escape',
        'flavour stop', 'plate-by-plate outing', 'hunger fix', 'proper sit-down',
        'culinary detour', 'comfort table',
      ],
      actions: [
        'Fix the craving right', 'Order to share', 'Build a proper spread', 'Eat like you mean it',
        'Try the house classic', 'Savour every plate', 'Skip cooking tonight', 'Split bold dishes',
        'Feast slowly', 'Follow the aroma', 'Go all-in on flavour', 'Sit down for a real meal',
      ],
      pairings: [
        'warm plates', 'bold spices', 'full hearts', 'shared mains', 'cold drinks',
        'crisp starters', 'good stories', 'second helpings', 'long meals', 'easy talk',
      ],
      timeHooks: [
        'Hungry-now', 'Proper', 'Weekend', 'Comfort-first', 'Midday',
        'Evening', 'Craving-proof', 'Long-lunch', 'Sit-down', 'Post-work',
      ],
    },
    whyOpeners: [
      'When snacks just won’t cut it,',
      'A proper, deeply satisfying table where',
      'Built for real appetites because',
      'Nothing resets a long day faster than great food — here',
      'A crowd-pleasing meal spot where',
      'Skip the sad desk lunch because',
      'Rich aromas and generous plates mean',
      'The kind of kitchen where you eat well right away and',
      'Ideal when everyone walks in genuinely hungry because',
      'Warm hospitality and bold flavours mean',
      'Turns a regular meal into a mini occasion because',
      'Come hungry and leave thoroughly happy — here',
    ],
    whyMiddles: [
      'freshly made classics sit right beside fun twists',
      'sharing two or three plates lets everyone taste the highlights',
      'you get real comfort without cutting corners on flavour',
      'the pacing feels generous, relaxed, and unhurried',
      'warm starters lead cleanly into standout mains',
      'every dish arrives ready to spark table-wide compliments',
      'bold textures and balanced seasoning steal the show',
      'there’s enough variety to keep picky and adventurous diners smiling',
      'eating slowly actually feels rewarding again',
      'great house sides tie the entire spread together',
      'even one surprise recommendation upgrades the whole meal',
      'the smell from the kitchen does all the convincing',
    ],
    whyClosers: {
      any: [
        'followed by a breezy post-meal stroll.',
        'leaving zero dishes in the sink and full smiles all around.',
        'making it well worth changing out of sweatpants for.',
        'so you head home properly satisfied.',
        'turning dinner into the best hour of your day.',
        'with leftovers or dessert as a happy bonus.',
      ],
      solo: [
        'where treating yourself to a full spread feels empowering.',
        'with zero compromise on picking the exact dish you crave.',
        'giving you a cozy, unhurried solo feast.',
        'so you eat well and completely unwind.',
      ],
      friend: [
        'giving you two plenty of time to share plates and catch up.',
        'because great food turns a quick dinner into a long story.',
        'making splitting dishes feel effortlessly fun.',
        'with a warm table built for real conversation.',
      ],
      group: [
        'so the whole crew builds a generous family-style feast.',
        'an easy win where everyone tries a bite of everything.',
        'keeping every craving and dietary note happily covered.',
        'turning a simple meal into a loud, happy table memory.',
      ],
    },
    steps: [
      {
        titles: [
          'Settle in hungry', 'Scope the aromas', 'Pick the best table',
          'Start with fresh water', 'Scan the specials', 'Set up for sharing',
          'Ease into the menu', 'Ask for the hero dish', 'Beat the wait',
          'Claim your feast spot',
        ],
        openers: [
          'Walk into {venue} ready to eat well and',
          'Once you arrive at {venue}, take one happy glance around and',
          'Pick a comfy table at {venue} with generous surface room and',
          'Start strong at {venue} by asking the server one simple thing:',
          'Ease straight into your seat at {venue} and',
          'Skip staring silently at a giant menu at {venue}; instead',
          'Catch the kitchen’s best rhythm at {venue} and',
          'Get comfortable at {venue} first —',
        ],
        middles: [
          'find out what dish locals order every single time they come back',
          'spot a fresh starter or house drink to wake up everyone’s appetite',
          'plan a smart balance of one crisp plate, one rich main, and a bright side',
          'flag any spice or dietary preferences upfront so every dish lands right',
          'choose a corner where everyone can easily reach the middle of the table',
          'spot the sizzling plates passing by for instant inspiration',
          'order a quick refreshing cooler or warm soup to kick things off',
          'agree to share at least half the order so everyone tries more flavours',
        ],
        closers: [
          'setting up a properly memorable spread.',
          'so the table feels abundant and easy.',
          'getting the meal off to a brilliant start.',
          'keeping choices simple and exciting.',
          'with zero menu regret.',
          'so every bite counts.',
        ],
        photoPrompts: [
          'Snap the warm dining room or table setting on arrival.',
          'Capture the menu specials before ordering.',
          'Take a shot of your refreshing starter drink.',
          'Frame the table glow and relaxed vibe.',
          'Shoot the inviting entrance sign.',
          'Capture the happy anticipation while waiting for round one.',
          'Snap an open-kitchen glimpse or aromatic counter.',
          'Take a quick seated shot as the meal begins.',
        ],
      },
      {
        titles: [
          'The feast lands', 'Build the spread', 'Taste & pass around',
          'Slow-savour round', 'Pass the hero plate', 'Best-bite showdown',
          'Go all-in on flavour', 'Table-wide verdict', 'Comfort in full',
          'Savour every forkful',
        ],
        openers: [
          'As soon as the main plates arrive,',
          'Pause for ten seconds to take in the spread, then',
          'Set the phones aside cleanly while it’s steaming hot and',
          'Turn the meal into a relaxed ritual:',
          'Dive into the flavours one by one —',
          'Eat slowly enough to actually enjoy it:',
          'Pass the dishes across the middle and',
          'Let the kitchen shine right now:',
        ],
        middles: [
          'pair bites of the hero dish with the chutneys, pickles, or sides alongside it',
          'call out the surprise winner that nobody expected to love most',
          'notice what makes this place’s version better than making it at home',
          'pause halfway through to share one good laugh or catch-up story',
          'balance rich mains with crisp textures or cooling sips',
          'claim the last corner bite cleanly without starting a friendly war',
          'enjoy the rare joy of eating freshly plated food with zero rush',
          'vote on whether this spot officially joins your regular rotation',
        ],
        closers: [
          'making the hunger vanish in the best way.',
          'filling both plates and conversations.',
          'turning dinner into a real reset.',
          'leaving everyone smiling silently mid-bite.',
          'keeping the meal rich and relaxed.',
          'for a thoroughly great sit-down.',
        ],
        photoPrompts: [
          'Take one gorgeous overhead shot of the full table spread!',
          'Capture steam or a crisp cheese/sauce pour close-up.',
          'Snap the standout main dish in natural table light.',
          'Shoot a happy mid-meal sharing moment.',
          'Frame the colourful sides lined up around the hero plate.',
          'Capture a quick toast over drinks beside the food.',
          'Take a candid smile shot between bites.',
          'Snap the winning dish up close to remember your order.',
        ],
      },
      {
        titles: [
          'Easy post-meal stroll', 'Digest & unwind', 'Walk off the feast',
          'Sweet finish or home?', 'The final verdict', 'Step out happy',
          'Golden finish', 'Wrap the table', 'Slow lane exit',
          'Full-heart sign-off',
        ],
        openers: [
          'Once you’re happily full,',
          'Don’t jump straight into a chair on wheels —',
          'Take a slow breath after paying the bill and',
          'Step outside feeling wonderfully satisfied and',
          'Give your meal a gentle five-minute landing:',
          'Close out the dinner smoothly —',
          'Pack any leftovers cleanly and',
          'Leave the kitchen glow behind and',
        ],
        middles: [
          'take an easy ten-minute walk down the block to settle the meal',
          'decide together whether you have room for a single shared sweet bite',
          'rate the winning dish in a quick Memory Lane note for next time',
          'soak in the evening breeze while talking about the week ahead',
          'grab a refreshing paan, mint, or plain water before heading back',
          'wave goodbye to the stress you walked in with an hour ago',
          'browse one calm lit-up corner or tree-lined lane nearby',
          'pick a fun follow-up spot to try together next month',
        ],
        closers: [
          'wrapping up a thoroughly satisfying outing.',
          'keeping the post-meal mood breezy and light.',
          'for a complete, feel-good evening.',
          'so the meal lingers pleasantly in memory.',
          'finishing with full stomachs and zero stress.',
          'sending everyone home genuinely happy.',
        ],
        photoPrompts: [
          'Snap a satisfied post-meal selfie outside.',
          'Capture the warmly lit street as you stroll it off.',
          'Take a shot of your final shared sweet or mint tea.',
          'Frame the restaurant façade so you find it easily again.',
          'Shoot the evening sky overhead on your walk back.',
          'Capture everyone smiling right after dinner.',
          'Take a playful takeaway-bag exit photo.',
          'Snap the calm night sidewalk wrap-up.',
        ],
      },
    ],
    packingCore: ['UPI / card', 'Water bottle', 'Charged phone'],
    packingBonus: ['Wet wipes', 'Pocket tissues', 'Light appetite', 'Mints', 'Extra napkin', 'Foldable tote (for leftovers)'],
  },
};

// ---------------------------------------------------------------------------
// Creative framing seeds injected into Gemini prompt so AI copy stays fresh
// ---------------------------------------------------------------------------
export const GEMINI_CREATIVE_ANGLES: string[] = [
  'spotlight an unexpected sensory detail (sound, light, aroma, texture)',
  'frame the outing like a mini story arc (prologue, highlight, coda)',
  'give it a witty, warm insider-local voice',
  'lead with a tiny zero-cost playful challenge on arrival',
  'keep the rhythm crisp, breezy, and effortlessly spontaneous',
  'focus on how the pace changes from street bustle to calm inside',
  'highlight a great conversation prompt woven naturally into the stop',
  'position it as a pocket-sized reset from everyday autopilot',
  'frame it around discovering one thing you would never make at home',
  'emphasise golden-hour / ambient light transitions and atmosphere',
  'give each step an evocative 2–4 word magazine-style title',
  'play up the joy of comparing two contrasting choices side by side',
  'lean into warmth, nostalgia, and human connection',
  'make it feel like a hidden recommendation from a well-travelled friend',
  'include a spontaneous 10-minute bonus stroll idea right nearby',
  'celebrate small everyday rituals elevated slightly',
];

export const GEMINI_TONE_STYLES: string[] = [
  'warm & sun-drenched',
  'cheeky & playful',
  'calm & restorative',
  'curious & observant',
  'effortlessly cool',
  'cozy & nostalgic',
  'bright & energising',
  'intimate & thoughtful',
  'adventurous yet easy',
  'fresh & minimalist',
];

export const GEMINI_CHALLENGE_HOOKS: string[] = [
  'pick one item nobody at the table has tried before',
  'notice three tiny visual details worth remembering',
  'keep phones face-down for the first 15 minutes',
  'rate your top two moments out of 10 with playful honesty',
  'ask the host/staff for their personal off-menu favourite',
  'take one unexpected side street right after leaving',
  'capture one candid detail shot instead of a posed photo',
  'trade one surprising recommendation before wrapping up',
  'give the outing a playful 3-word title for Memory Lane',
  'find the single quietest or best-lit corner on arrival',
];

export function buildGeminiCreativeBrief(seedStr: string): string {
  const rng = createRng(hashSeed(seedStr));
  const angle = pick(GEMINI_CREATIVE_ANGLES, rng);
  const tone = pick(GEMINI_TONE_STYLES, rng);
  const hook = pick(GEMINI_CHALLENGE_HOOKS, rng);
  return `CREATIVE ANGLE (keep wording super fresh and NEVER repeat generic clichés like "slow coffee & catch-up"): ${angle}. Tone: ${tone}. Weave in this subtle micro-challenge: "${hook}".`;
}

// ---------------------------------------------------------------------------
// Varied MCQ Quiz phrasing banks (4 clean cards, fresh wording every shuffle!)
// ---------------------------------------------------------------------------
export interface QuizOptionVariant {
  id: string;
  canonicalLabel: string;
  promptHint: string;
  iconKey: string;
  labelVariants: string[];
  sublabelVariants: string[];
}

export interface QuizQuestionBank {
  id: 'hunger' | 'energy' | 'occasion' | 'company';
  questionVariants: string[];
  helperVariants: string[];
  options: QuizOptionVariant[];
}

export const QUIZ_BANKS: QuizQuestionBank[] = [
  {
    id: 'hunger',
    questionVariants: [
      'Are you hungry right now?',
      'What is your stomach saying?',
      'Should food lead the plan?',
      'How big is your appetite right now?',
      'Start with the cravings — hungry?',
    ],
    helperVariants: [
      'Pick one to shape the stops',
      'Tap whatever sounds best right now',
      'One quick pick — we’ll tune the search',
      'Honest answer wins every time',
    ],
    options: [
      {
        id: 'proper-meal',
        canonicalLabel: 'Starving — need a proper meal',
        promptHint: 'hearty meal restaurant',
        iconKey: 'utensils',
        labelVariants: [
          'Proper meal, please',
          'Starving — feed me well',
          'Big appetite right now',
          'A real sit-down feast',
          'Mains first, snacks later',
        ],
        sublabelVariants: [
          'Hearty plates & real comfort',
          'Dinner or lunch worth sitting for',
          'Full spread, zero shortcuts',
        ],
      },
      {
        id: 'sweet-craving',
        canonicalLabel: 'Craving something sweet',
        promptHint: 'artisan dessert bakery',
        iconKey: 'cake',
        labelVariants: [
          'Something sweet',
          'Dessert detour',
          'Craving sugar & bakes',
          'Treat-yourself bite',
          'Pastry or gelato run',
        ],
        sublabelVariants: [
          'Bakeries, cakes & fresh treats',
          'Warm glaze or cool scoop',
          'Sweet reward, no guilt',
        ],
      },
      {
        id: 'coffee-light',
        canonicalLabel: 'Just coffee & a light bite',
        promptHint: 'specialty coffee cafe',
        iconKey: 'coffee',
        labelVariants: [
          'Coffee & a light bite',
          'Just a great cup',
          'Brew + small snack',
          'Light bite & caffeine',
          'Quick café fuel',
        ],
        sublabelVariants: [
          'Pour-overs, tea & easy nibbles',
          'Warm mugs & calm tables',
          'Simple, light & satisfying',
        ],
      },
      {
        id: 'not-hungry',
        canonicalLabel: 'Not hungry — skip food',
        promptHint: 'activities parks galleries',
        iconKey: 'sparkles',
        labelVariants: [
          'Skip food — do something',
          'Not hungry right now',
          'Activities over eating',
          'Full already — take me out',
          'Pure experience mode',
        ],
        sublabelVariants: [
          'Parks, studios, walks & gems',
          'Zero food focus required',
          'Fresh air or hands-on fun',
        ],
      },
    ],
  },
  {
    id: 'energy',
    questionVariants: [
      'What is your energy level?',
      'How much battery do you have?',
      'What pace feels right today?',
      'How active do you want to get?',
      'Pick today’s exact speed',
    ],
    helperVariants: [
      'Match the plan to your real energy',
      'No pressure to overdo it',
      'Choose the rhythm that feels good',
      'From horizontal cozy to buzzing loud',
    ],
    options: [
      {
        id: 'cozy-slow',
        canonicalLabel: 'Low-key & cozy',
        promptHint: 'quiet cozy tucked-away spot',
        iconKey: 'armchair',
        labelVariants: [
          'Low-key & cozy',
          'Soft & unhurried',
          'Zero-rush comfort',
          'Quiet corner energy',
          'Gentle & grounded',
        ],
        sublabelVariants: [
          'Warm seats, soft sound, easy pace',
          'Low battery? Still a great plan',
          'Calm hideaways nearby',
        ],
      },
      {
        id: 'walk-move',
        canonicalLabel: 'Want a good walk',
        promptHint: 'scenic park neighbourhood stroll',
        iconKey: 'footprints',
        labelVariants: [
          'Up for a good walk',
          'Fresh air & footsteps',
          'Stretch my legs out',
          'Scenic roam mode',
          'Outdoors & moving',
        ],
        sublabelVariants: [
          'Parks, lakes & leafy lanes',
          'Easy wander under open sky',
          'Good breeze, easy pace',
        ],
      },
      {
        id: 'make-try',
        canonicalLabel: 'Want to make something',
        promptHint: 'hands-on pottery art workshop',
        iconKey: 'palette',
        labelVariants: [
          'Make or try something',
          'Hands-on & curious',
          'Build a cool skill',
          'Creative energy today',
          'Do something tactile',
        ],
        sublabelVariants: [
          'Pottery, art, crafts & browsing',
          'Get off autopilot & create',
          'Fun beginner-friendly spots',
        ],
      },
      {
        id: 'buzzing-social',
        canonicalLabel: 'Buzzing & loud energy',
        promptHint: 'lively hangout music venue',
        iconKey: 'flame',
        labelVariants: [
          'Buzzing & social',
          'High energy tonight',
          'Loud laughs & music',
          'Ready for a lively scene',
          'Turn the volume up',
        ],
        sublabelVariants: [
          'Live music, rooftops & buzzing spots',
          'Big energy, bright atmosphere',
          'Shake off the whole week',
        ],
      },
    ],
  },
  {
    id: 'occasion',
    questionVariants: [
      'What are you in the mood for?',
      'What’s the heart of this outing?',
      'What would make today feel great?',
      'Pick the vibe you’re chasing',
      'What kind of moment is this?',
    ],
    helperVariants: [
      'We’ll shape the angle around this',
      'One tap defines the whole mood',
      'Pick the feeling you want after',
      'Follow your first instinct',
    ],
    options: [
      {
        id: 'deep-talk',
        canonicalLabel: 'Long catch-up & deep talk',
        promptHint: 'comfortable seating unhurried conversation',
        iconKey: 'message',
        labelVariants: [
          'Long catch-up',
          'Deep talk & laughs',
          'Unhurried conversation',
          'Real talk, no rush',
          'Catch up properly',
        ],
        sublabelVariants: [
          'Easy acoustics & comfy seats',
          'Skip the small talk today',
          'Stay as long as you like',
        ],
      },
      {
        id: 'reset-solo',
        canonicalLabel: 'Quick mental reset',
        promptHint: 'peaceful restorative escape',
        iconKey: 'wind',
        labelVariants: [
          'Quick mental reset',
          'Clear my head out',
          'Unplug & breathe',
          'Fresh-start break',
          'Calm reboot',
        ],
        sublabelVariants: [
          'Quiet corners & soothing space',
          'Trade noise for breathing room',
          'Leave lighter than you arrived',
        ],
      },
      {
        id: 'celebrate',
        canonicalLabel: 'Celebrate or treat ourselves',
        promptHint: 'memorable special outing',
        iconKey: 'party',
        labelVariants: [
          'Celebrate something',
          'Treat ourselves big',
          'Special-day vibe',
          'Toast a win today',
          'Make it feel festive',
        ],
        sublabelVariants: [
          'Standout picks worth remembering',
          'Upgrade a plain afternoon',
          'Big smiles & good energy',
        ],
      },
      {
        id: 'something-new',
        canonicalLabel: 'Try something totally new',
        promptHint: 'unique unusual local gem',
        iconKey: 'compass',
        labelVariants: [
          'Something totally new',
          'Surprise me today',
          'Hidden local gem',
          'Off the usual route',
          'Pure curiosity mode',
        ],
        sublabelVariants: [
          'Fresh spots outside your usual loop',
          'Stories worth telling after',
          'Twist your normal weekend',
        ],
      },
    ],
  },
  {
    id: 'company',
    questionVariants: [
      'Who is coming with you?',
      'Rolling solo or bringing backup?',
      'Pick your crew for this one',
      'Who gets to join the plan?',
    ],
    helperVariants: [
      'Friend & Group open your picker to blend personalities',
      'We tune every stop to who’s actually coming',
      'Personalities blend automatically once chosen',
    ],
    options: [
      {
        id: 'solo',
        canonicalLabel: 'solo',
        promptHint: 'solo friendly',
        iconKey: 'user',
        labelVariants: [
          'Just me (Solo)',
          'Solo escape',
          'My own pace',
          'Riding solo today',
        ],
        sublabelVariants: [
          'Zero compromises, pure freedom',
          'Tailored to your personality',
          'Quiet comfort & easy rhythm',
        ],
      },
      {
        id: 'friend',
        canonicalLabel: 'friend',
        promptHint: 'two friends outing',
        iconKey: 'user-plus',
        labelVariants: [
          'With a friend',
          'Pick specific friend(s)',
          'Bring a buddy',
          'Duo / bestie plan',
        ],
        sublabelVariants: [
          'Choose who — blend both tastes',
          'Opens your friend picker',
          'Tailored to everyone coming',
        ],
      },
      {
        id: 'group',
        canonicalLabel: 'group',
        promptHint: 'friend group outing',
        iconKey: 'users',
        labelVariants: [
          'With a group',
          'Bring the whole crew',
          'Pick a friend group',
          'Squad outing',
        ],
        sublabelVariants: [
          'Choose a group — blend all vibes',
          'Opens your group picker',
          'Honours budget & dietary notes',
        ],
      },
    ],
  },
];

export interface RenderedQuizOption {
  id: string;
  canonicalLabel: string;
  promptHint: string;
  iconKey: string;
  label: string;
  sublabel: string;
}

export interface RenderedQuizCard {
  id: 'hunger' | 'energy' | 'occasion' | 'company';
  question: string;
  helper: string;
  options: RenderedQuizOption[];
}

/**
 * Generates freshly worded copy for all 4 MCQ quiz cards using a variation seed.
 * Same seed = deterministic; bumping seed (Shuffle button) = brand-new phrasing.
 */
export function buildQuizDeck(variationSeed: number): RenderedQuizCard[] {
  return QUIZ_BANKS.map((bank, qi) => {
    const rng = createRng(hashSeed(`quiz:${bank.id}:${qi}:${variationSeed}`));
    return {
      id: bank.id,
      question: pick(bank.questionVariants, rng),
      helper: pick(bank.helperVariants, rng),
      options: bank.options.map((opt) => ({
        id: opt.id,
        canonicalLabel: opt.canonicalLabel,
        promptHint: opt.promptHint,
        iconKey: opt.iconKey,
        label: pick(opt.labelVariants, rng),
        sublabel: pick(opt.sublabelVariants, rng),
      })),
    };
  });
}

function matchMoodId(
  cardId: 'hunger' | 'energy' | 'occasion',
  rawValue: string | undefined
): string | null {
  if (!rawValue) return null;
  const bank = QUIZ_BANKS.find((b) => b.id === cardId);
  if (!bank) return null;
  const match = bank.options.find(
    (o) => o.id === rawValue || o.canonicalLabel === rawValue
  );
  return match ? match.id : null;
}

const ADAPTIVE_CARD2_BY_HUNGER: Record<
  string,
  {
    questions: string[];
    helpers: string[];
    overrides: Record<string, { labels: string[]; sublabels: string[] }>;
  }
> = {
  'proper-meal': {
    questions: [
      'What kind of feast fits tonight?',
      'Big appetite — what’s the dining vibe?',
      'How do you want this meal to feel?',
    ],
    helpers: [
      'Picked because you’re ready for a proper meal',
      'Shaping the meal spot around your exact pace',
    ],
    overrides: {
      'cozy-slow': {
        labels: ['Cozy comfort sit-down', 'Warm, quiet table'],
        sublabels: ['Unhurried dinner & easy acoustics', 'Comfort classics, zero rush'],
      },
      'walk-move': {
        labels: ['Meal + scenic walk', 'Dinner then a stroll'],
        sublabels: ['Eat well, then wander a leafy lane', 'Balanced evening out'],
      },
      'make-try': {
        labels: ['Unique chef / regional spot', 'Tasting or interactive meal'],
        sublabels: ['New flavours worth talking about', 'Beyond your usual takeout'],
      },
      'buzzing-social': {
        labels: ['Lively table & music', 'Buzzing dinner hangout'],
        sublabels: ['Shared plates, warm glow & laughs', 'Big evening energy'],
      },
    },
  },
  'sweet-craving': {
    questions: [
      'Sweet tooth it is — what’s the pace?',
      'How should we do this dessert run?',
      'Pick the vibe for your treat stop',
    ],
    helpers: [
      'Tailored for your sweet craving',
      'From tucked-away bakeries to stroll-and-scoop',
    ],
    overrides: {
      'cozy-slow': {
        labels: ['Quiet bakery corner', 'Warm slice & slow sit'],
        sublabels: ['Soft light & fresh bakes', 'Zero hurry, pure comfort'],
      },
      'walk-move': {
        labels: ['Treat + neighbourhood walk', 'Gelato / pastry stroll'],
        sublabels: ['Grab something sweet, walk the block', 'Golden-hour snack energy'],
      },
      'make-try': {
        labels: ['Artisan tasting flight', 'Bold seasonal dessert'],
        sublabels: ['Compare wild-card flavours', 'Patisserie or chocolate studio'],
      },
      'buzzing-social': {
        labels: ['Lively late-day sweet spot', 'Fun bustling dessert bar'],
        sublabels: ['Great energy for sharing plates', 'Turn dessert into an event'],
      },
    },
  },
  'coffee-light': {
    questions: [
      'What kind of café mood?',
      'Picked coffee — now set the scene',
      'Where should that cup take you?',
    ],
    helpers: [
      'Adapting your café search to your energy',
      'One tap picks the exact table vibe',
    ],
    overrides: {
      'cozy-slow': {
        labels: ['Quiet sunlit window seat', 'Tucked-away reading nook'],
        sublabels: ['Calm playlists & slow pour-overs', 'Zero rush, total peace'],
      },
      'walk-move': {
        labels: ['Coffee & leafy lane walk', 'Cup first, wander after'],
        sublabels: ['Great brew paired with fresh air', 'Easy 90-minute reset'],
      },
      'make-try': {
        labels: ['Specialty roastery / creative café', 'Try a wild seasonal brew'],
        sublabels: ['Single-origin notes & cool spaces', 'Upgrade your usual latte'],
      },
      'buzzing-social': {
        labels: ['Bustling patio & good hum', 'Lively neighbourhood café'],
        sublabels: ['Warm energy & people-watching', 'Great spot for big laughs'],
      },
    },
  },
  'not-hungry': {
    questions: [
      'No food needed — what sounds fun?',
      'Skipping meals today — pick the energy',
      'What kind of experience pulls you in?',
    ],
    helpers: [
      'Focusing purely on places to do & explore',
      'Zero restaurant filler',
    ],
    overrides: {
      'cozy-slow': {
        labels: ['Calm, quiet escape', 'Peaceful indoor/shaded spot'],
        sublabels: ['Bookstores, quiet lawns & calm corners', 'Low battery, high recharge'],
      },
      'walk-move': {
        labels: ['Proper outdoor walk', 'Lakes, parks & open sky'],
        sublabels: ['Stretch your legs & breathe easy', 'Fresh air over traffic noise'],
      },
      'make-try': {
        labels: ['Hands-on studio or workshop', 'Pottery, art or crafts'],
        sublabels: ['Make something with your hands', 'Fun beginner-friendly spots'],
      },
      'buzzing-social': {
        labels: ['Music, energy & nightlife', 'Loud, lively hangout'],
        sublabels: ['Live tunes, lounges & fun nights', 'Shake off the whole week'],
      },
    },
  },
};

const ADAPTIVE_CARD3_BY_COMBO: Record<
  string,
  {
    questions: string[];
    helpers: string[];
    overrides: Record<string, { labels: string[]; sublabels: string[] }>;
  }
> = {
  'walk-move': {
    questions: [
      'What kind of walk sounds best?',
      'Why are we stepping outside today?',
    ],
    helpers: ['Tuned for an outdoor walk & fresh air'],
    overrides: {
      'deep-talk': {
        labels: ['Walk-and-talk catch-up', 'Side-by-side real talk'],
        sublabels: ['Easy pace for honest conversation', 'Zero noisy tables in between'],
      },
      'reset-solo': {
        labels: ['Clear my head outdoors', 'Golden-hour quiet reset'],
        sublabels: ['Quiet trails & open sky', 'Unplug from screens fast'],
      },
      celebrate: {
        labels: ['Scenic treat walk', 'Special golden-hour stroll'],
        sublabels: ['Prettiest corners & a drink after', 'Mini weekend upgrade'],
      },
      'something-new': {
        labels: ['Explore an unfamiliar block', 'Hidden lane wander'],
        sublabels: ['Fresh sights outside your loop', 'Zero-map curiosity'],
      },
    },
  },
  'make-try': {
    questions: [
      'What would make this session unforgettable?',
      'Pick the spirit of today’s hands-on stop',
    ],
    helpers: ['Built around doing something tactile & new'],
    overrides: {
      'deep-talk': {
        labels: ['Make & chat side by side', 'Relaxed creative catch-up'],
        sublabels: ['Zero awkward pauses while busy', 'Easy laughs over first tries'],
      },
      'reset-solo': {
        labels: ['Mindful flow-state break', 'Screen-free creative reboot'],
        sublabels: ['Get lost in shapes & textures', 'Leave calmer than you came'],
      },
      celebrate: {
        labels: ['Make a keepsake together', 'Special occasion craft'],
        sublabels: ['Walk out with a real memory', 'Better than a standard dinner'],
      },
      'something-new': {
        labels: ['Total beginner adventure', 'Try a wild new skill'],
        sublabels: ['Zero perfection pressure', 'Guaranteed funny story'],
      },
    },
  },
  'buzzing-social': {
    questions: [
      'What are we bringing the energy for?',
      'What’s the headline of tonight?',
    ],
    helpers: ['Matching the right buzzing vibe'],
    overrides: {
      'deep-talk': {
        labels: ['Long, loud catch-up', 'Table-full of stories'],
        sublabels: ['Warm booths & shared plates', 'Time flies past midnight'],
      },
      'reset-solo': {
        labels: ['Shake off the week fast', 'Decompress with live vibes'],
        sublabels: ['Good tunes & crisp mocktails', 'Instant mood flip'],
      },
      celebrate: {
        labels: ['Proper toast & celebration', 'Go big on the evening'],
        sublabels: ['Standout pours & bright lights', 'Make it feel like a milestone'],
      },
      'something-new': {
        labels: ['Hidden lively gem', 'Off-route hangout spot'],
        sublabels: ['Skip the usual crowded chain', 'Find a fresh favourite'],
      },
    },
  },
  'cozy-slow': {
    questions: [
      'What makes this slow outing feel right?',
      'Low-key mood — what’s the heart of it?',
    ],
    helpers: ['Keeping it calm, warm, and effortless'],
    overrides: {
      'deep-talk': {
        labels: ['Long honest catch-up', 'No-rush deep conversation'],
        sublabels: ['Soft soundtrack & comfy seats', 'Jump right past small talk'],
      },
      'reset-solo': {
        labels: ['Pure peaceful reboot', 'Quiet hour for myself'],
        sublabels: ['Warm light & breathing room', 'Total weekday unwind'],
      },
      celebrate: {
        labels: ['Quiet little treat', 'Understated celebration'],
        sublabels: ['Warm indulgence without crowds', 'Cozy upgrade to the day'],
      },
      'something-new': {
        labels: ['Tucked-away new gem', 'Secret local corner'],
        sublabels: ['Somewhere you haven’t tried yet', 'Calm curiosity mode'],
      },
    },
  },
};

function buildAdaptiveCard4Heading(
  hungerId: string | null,
  energyId: string | null,
  occasionId: string | null
): { question: string; helper: string } {
  if (hungerId === 'proper-meal' && energyId === 'buzzing-social') {
    return {
      question: 'Who’s joining this feast?',
      helper: 'Friend & Group open your picker to blend everyone’s food & vibe profiles',
    };
  }
  if (hungerId === 'sweet-craving' && energyId === 'walk-move') {
    return {
      question: 'Who’s coming on the dessert walk?',
      helper: 'Pick specific friends or a group — we’ll honour everyone’s sweet tooth',
    };
  }
  if (hungerId === 'coffee-light') {
    return {
      question: 'Who’s across the coffee table?',
      helper: 'Solo peace or catching up? Friend & Group blend both personalities',
    };
  }
  if (energyId === 'make-try') {
    return {
      question: 'Who’s making something with you?',
      helper: 'Choose your buddy or group to tailor the creative pick',
    };
  }
  if (energyId === 'walk-move') {
    return {
      question: 'Who’s walking this loop with you?',
      helper: 'Blend everyone’s pace and favourite neighbourhood stops',
    };
  }
  if (occasionId === 'reset-solo') {
    return {
      question: 'Keeping this reset solo or bringing backup?',
      helper: 'Whatever helps you genuinely recharge today',
    };
  }
  if (occasionId === 'celebrate') {
    return {
      question: 'Who are we celebrating with?',
      helper: 'Friend & Group pull in everyone’s personality and budget',
    };
  }
  return {
    question: 'Who is coming with you?',
    helper: 'Friend & Group open your picker to blend personalities automatically',
  };
}

/**
 * Generates an adaptive 4-card MCQ quiz deck where Cards 2, 3, and 4 dynamically
 * rewrite their questions and options based on what the user already picked!
 */
export function buildAdaptiveQuizDeck(
  selection: { hunger?: string; energy?: string; occasion?: string },
  variationSeed: number
): RenderedQuizCard[] {
  const baseDeck = buildQuizDeck(variationSeed);
  const hungerId = matchMoodId('hunger', selection.hunger);
  const energyId = matchMoodId('energy', selection.energy);
  const occasionId = matchMoodId('occasion', selection.occasion);

  return baseDeck.map((card) => {
    if (card.id === 'energy' && hungerId && ADAPTIVE_CARD2_BY_HUNGER[hungerId]) {
      const cfg = ADAPTIVE_CARD2_BY_HUNGER[hungerId];
      const rng = createRng(hashSeed(`adapt:energy:${hungerId}:${variationSeed}`));
      return {
        ...card,
        question: pick(cfg.questions, rng),
        helper: pick(cfg.helpers, rng),
        options: card.options.map((opt) => {
          const ov = cfg.overrides[opt.id];
          if (!ov) return opt;
          return {
            ...opt,
            label: pick(ov.labels, rng),
            sublabel: pick(ov.sublabels, rng),
          };
        }),
      };
    }

    if (card.id === 'occasion' && energyId && ADAPTIVE_CARD3_BY_COMBO[energyId]) {
      const cfg = ADAPTIVE_CARD3_BY_COMBO[energyId];
      const rng = createRng(hashSeed(`adapt:occasion:${energyId}:${hungerId || ''}:${variationSeed}`));
      return {
        ...card,
        question: pick(cfg.questions, rng),
        helper: pick(cfg.helpers, rng),
        options: card.options.map((opt) => {
          const ov = cfg.overrides[opt.id];
          if (!ov) return opt;
          return {
            ...opt,
            label: pick(ov.labels, rng),
            sublabel: pick(ov.sublabels, rng),
          };
        }),
      };
    }

    if (card.id === 'company') {
      const heading = buildAdaptiveCard4Heading(hungerId, energyId, occasionId);
      return {
        ...card,
        question: heading.question,
        helper: heading.helper,
      };
    }

    return card;
  });
}

/**
 * Picks an editorial cover image key for the Plan quiz card so the card's
 * atmosphere shifts smoothly as the user makes selections.
 */
export function resolveQuizImageKey(
  selection: { hunger?: string; energy?: string; occasion?: string }
): 'hero' | 'pottery' | 'dessert' | 'lake' | 'market' | 'vinyl' {
  const hungerId = matchMoodId('hunger', selection.hunger);
  const energyId = matchMoodId('energy', selection.energy);

  if (energyId === 'make-try') return 'pottery';
  if (energyId === 'walk-move') return 'lake';
  if (energyId === 'buzzing-social') return 'vinyl';
  if (hungerId === 'sweet-craving') return 'dessert';
  if (hungerId === 'not-hungry') return 'market';
  return 'hero';
}

// ---------------------------------------------------------------------------
// Title, Why-Line, Step & Packing synthesizer (lakhs+ coherent combinations)
// ---------------------------------------------------------------------------
export interface SynthesizedVibeCopy {
  headline: string;
  whyLine: string;
  steps: ExperienceStep[];
  thingsToCarry: string[];
}

export interface SynthesizeOptions {
  vibeKey: VenueVibeKey;
  venueName: string;
  seedKey: string;
  company?: CompanyType;
  moodDetails?: MoodSelection;
  usedTitles?: Set<string>;
  usedWhyOpeners?: Set<string>;
  usedStepTitles?: Set<string>;
}

const TITLE_PATTERNS: Array<(g: TitleGrammar, venue: string, rng: () => number) => string> = [
  (g, v, r) => `${pick(g.adjectives, r)} ${pick(g.nouns, r)} at ${v}`,
  (g, v, r) => `${pick(g.actions, r)} at ${v}`,
  (g, v, r) => `${pick(g.timeHooks, r)} ${pick(g.nouns, r)} · ${v}`,
  (g, v, r) => `${v}: ${pick(g.actions, r)}`,
  (g, v, r) => `${pick(g.adjectives, r)} ${pick(g.pairings, r)} at ${v}`,
  (g, v, r) => `${pick(g.timeHooks, r)} ${pick(g.adjectives, r).toLowerCase()} stop at ${v}`,
];

function fillVenue(template: string, venueName: string): string {
  return template.replace(/\{venue\}/g, venueName);
}

/**
 * Generates non-repetitive, natural-sounding copy for a real venue using
 * deterministic seeding + optional session-wide anti-repeat sets.
 */
export function synthesizeVenueCopy(opts: SynthesizeOptions): SynthesizedVibeCopy {
  const bank = VIBE_COPY_BANKS[opts.vibeKey];
  const rng = createRng(hashSeed(`${opts.vibeKey}:${opts.seedKey}`));

  // Title (avoid repeating identical pattern/phrase in same list)
  let headline = '';
  for (let attempt = 0; attempt < 20; attempt++) {
    const patternFn = pick(TITLE_PATTERNS, rng);
    const candidate = patternFn(bank.titles, opts.venueName, rng);
    const signature = candidate.replace(opts.venueName, '').trim();
    if (!opts.usedTitles || !opts.usedTitles.has(signature)) {
      opts.usedTitles?.add(signature);
      headline = candidate;
      break;
    }
  }
  if (!headline) {
    headline = `${pick(bank.titles.adjectives, rng)} ${pick(bank.titles.nouns, rng)} at ${opts.venueName}`;
  }

  // Why-for-you line (opener × middle × company-matched closer + optional mood flavour)
  const opener = pick(bank.whyOpeners, rng, opts.usedWhyOpeners);
  const middle = pick(bank.whyMiddles, rng);
  const closerPool =
    opts.company && bank.whyClosers[opts.company].length > 0 && rng() < 0.72
      ? bank.whyClosers[opts.company]
      : bank.whyClosers.any;
  const closer = pick(closerPool, rng);
  const whyLine = `${opener} ${middle} ${closer}`;

  // 3 unique on-arrival experience steps
  const durations: [number, number, number] =
    opts.vibeKey === 'creative'
      ? [25, 65, 30]
      : opts.vibeKey === 'nightlife'
        ? [25, 65, 30]
        : opts.vibeKey === 'dessert'
          ? [15, 35, 25]
          : opts.vibeKey === 'meal'
            ? [15, 50, 25]
            : opts.vibeKey === 'culture'
              ? [30, 40, 20]
              : opts.vibeKey === 'park'
                ? [30, 30, 30]
                : [15, 50, 25];

  const steps: ExperienceStep[] = bank.steps.map((stepBank, idx) => {
    const stTitle = pick(stepBank.titles, rng, opts.usedStepTitles);
    const sOpen = fillVenue(pick(stepBank.openers, rng), opts.venueName);
    const sMid = pick(stepBank.middles, rng);
    const sClose = pick(stepBank.closers, rng);
    const separator = sOpen.endsWith(':') || sOpen.endsWith('—') ? ' ' : ' ';
    const rawDesc = `${sOpen}${separator}${sMid} ${sClose}`.replace(/\s+/g, ' ').trim();
    const description = rawDesc.endsWith('.') || rawDesc.endsWith('!') ? rawDesc : `${rawDesc}.`;
    const photoPrompt = pick(stepBank.photoPrompts, rng);
    return {
      order: idx + 1,
      title: stTitle,
      description,
      durationMins: durations[idx],
      photoPrompt,
    };
  });

  // Packing list (core + 2 varied contextual bonuses)
  const bonus = pickMany(bank.packingBonus, 2, rng);
  const thingsToCarry = [...bank.packingCore, ...bonus];

  return { headline, whyLine, steps, thingsToCarry };
}

/**
 * Computes the true mathematical count of distinct combinations across the repository
 * (titles, why-lines, and 3-step plans) — zero guesswork.
 */
export function calculateCombinationStats(): {
  titleCombinations: number;
  whyLineCombinations: number;
  threeStepPlanCombinations: number;
  totalCombinations: number;
} {
  let titleCombinations = 0;
  let whyLineCombinations = 0;
  let threeStepPlanCombinations = 0;

  for (const key of Object.keys(VIBE_COPY_BANKS) as VenueVibeKey[]) {
    const b = VIBE_COPY_BANKS[key];
    const t = b.titles;
    const vibeTitles =
      t.adjectives.length * t.nouns.length +
      t.actions.length * 2 +
      t.timeHooks.length * t.nouns.length +
      t.adjectives.length * t.pairings.length +
      t.timeHooks.length * t.adjectives.length;
    titleCombinations += vibeTitles;

    const totalClosers =
      b.whyClosers.any.length +
      b.whyClosers.solo.length +
      b.whyClosers.friend.length +
      b.whyClosers.group.length;
    whyLineCombinations += b.whyOpeners.length * b.whyMiddles.length * totalClosers;

    const stepCombos = b.steps.reduce((acc, s) => {
      const perStep = s.titles.length * s.openers.length * s.middles.length * s.closers.length;
      return acc * perStep;
    }, 1);
    threeStepPlanCombinations += stepCombos;
  }

  return {
    titleCombinations,
    whyLineCombinations,
    threeStepPlanCombinations,
    totalCombinations: titleCombinations + whyLineCombinations + threeStepPlanCombinations,
  };
}
