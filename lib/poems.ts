/**
 * Every flower in the garden hides a poem.
 * Edit freely: add a poem to any flower group, or a whole new group
 * (type, mood, centre colour, petal colours, poems). Colours are hex numbers.
 * Each poem is [title, lines] — use \n for line breaks.
 */

export type Poem = [title: string, lines: string];

export interface FlowerGroup {
  /** Flower name shown on the poem card, e.g. "Rose". */
  type: string;
  /** Little mood line shown next to the flower name. */
  mood: string;
  /** Flower centre colour (hex number). */
  center: number;
  /** Petal colours (hex numbers), picked at random per flower. */
  colors: number[];
  poems: Poem[];
}

export const GARDEN: FlowerGroup[] = [
  { type: "Rose", mood: "for tenderness", center: 0xf7c948,
    colors: [0xe75480, 0xf28bb4, 0xd63d63, 0xf7a8b8, 0xc93a5e],
    poems: [
      ["Where You Laugh", "The garden learned your name\nfrom the way light lingers\nwhere you have laughed."],
      ["A Small Vow", "I will keep a place for you\nin every ordinary day,\nthe way roses keep the sun."],
      ["Nearness", "You are not far.\nEven the silence between us\nhas started to bloom."],
      ["The Red Thread", "Something tender ties\nmy mornings to your name —\nI follow it gladly."],
      ["After Rain", "Love is not the storm.\nIt is the hand that stays\nwhen the petals are wet."],
      ["Your Shadow", "Even your shadow\nwalks gently,\nas if the earth were listening."],
      ["First Light, Again", "Every dawn I choose you\nthe way a rose chooses\nto open anyway."],
      ["Stay", "Stay a little longer;\nthe evening is softer\nwith you in it."]
    ] },
  { type: "Marigold", mood: "for warmth", center: 0xb3541e,
    colors: [0xf59e0b, 0xf97316, 0xfbbf24, 0xea7c28, 0xf6ad2d],
    poems: [
      ["Kitchen Light", "Somewhere a kettle hums,\na window glows amber —\nhome is a small, warm verb."],
      ["Ember", "You carry a quiet fire\nthat never asks for praise,\nonly somewhere to warm."],
      ["Homecoming", "The road was long,\nbut the marigolds at the gate\nremembered my name."],
      ["The Warm Hour", "Between the day's last errand\nand the first star,\nthere is an hour made of honey."],
      ["Grandmother's Courtyard", "She watered the marigolds\nand every worry in the house\nloosened its grip."],
      ["Festival", "String the doorway with orange,\nlet the lamps be lit early —\njoy loves an invitation."],
      ["Bread and Honey", "Simple things, shared slowly,\noutshine every feast\nthat nobody remembers."],
      ["Golden, Not Gone", "What the sun leaves behind\nis not darkness.\nIt is gold, cooling in the grass."]
    ] },
  { type: "Buttercup", mood: "for joy", center: 0xd97706,
    colors: [0xfde047, 0xfacc15, 0xfff3a3, 0xf7d154, 0xffe066],
    poems: [
      ["Small Sun", "A buttercup holds its chin up\nto a sky a million times bigger.\nBe that unbothered."],
      ["Laughter, Stored", "Keep some laughter in your pocket\nfor the grey Tuesdays.\nIt keeps surprisingly well."],
      ["Morning Errand", "The sun came up early today\njust to see\nwhat you would do with it."],
      ["The Yellow Hour", "Happiness is rarely loud.\nIt is yellow, and brief,\nand standing right beside you."],
      ["Childhood, Briefly", "Hold a buttercup to your chin —\nif it glows, you still remember\nhow to play."],
      ["Good News", "Somewhere, right now,\nsomething small is going right\nbecause you exist."],
      ["Pocketful of Light", "Carry less worry.\nCarry more light.\nThe pockets were made for it."],
      ["Dance Anyway", "The music is imperfect,\nthe floor is grass —\ndance anyway."]
    ] },
  { type: "Lavender", mood: "for dreams", center: 0xe9d5ff,
    colors: [0xa78bfa, 0x8b7cf6, 0xc4b5fd, 0x9d8df1, 0xb794f6],
    poems: [
      ["Dream, Kept", "Fold your dream small\nand keep it where\nthe daylight cannot argue."],
      ["Violet Weather", "Inside you there is weather\nno forecast can name.\nDress for wonder."],
      ["The Moon's Letter", "The moon writes nightly\nin silver on the fields.\nMost of it is about you."],
      ["Sleep, Softly", "Let the day unbutton itself.\nTomorrow can wait\noutside the door."],
      ["What Stars Practice", "Stars practice shining\nfor no audience at all.\nThere is a lesson in that."],
      ["A Wish, Folded", "Make the wish.\nFold it twice.\nPlant it where you will walk."],
      ["Twilight Study", "Between purple and blue\nthe world holds its breath —\nthat is where poems live."],
      ["Keep Dreaming", "The dream did not expire.\nIt was only\nwaiting for you to return."]
    ] },
  { type: "Moonflower", mood: "for calm", center: 0xf7c948,
    colors: [0xffffff, 0xfdf6ec, 0xf3ead8, 0xfffaf0, 0xf5eedd],
    poems: [
      ["Breath", "In, like a petal opening.\nOut, like evening settling.\nThat is the whole prayer."],
      ["Still Water", "Be still enough\nand the sky will come down\nto rest on you."],
      ["The Pause", "Between one worry and the next\nthere is a white, quiet room.\nVisit it often."],
      ["Peace Is a Place", "Peace is not the absence of noise.\nIt is a bench\nin the middle of it."],
      ["Slow Morning", "Let the tea cool a little.\nLet the light arrive\nat its own pace."],
      ["Unclench", "Open your hands.\nThe thing you were gripping\nwas never holding you."],
      ["Moonlit Calm", "The moonflower opens at dusk\nto prove that softness\nalso has its hour."],
      ["Enough", "For today, this is enough:\na breath, a flower,\na sky that asks nothing."]
    ] },
  { type: "Bluebell", mood: "for hope", center: 0xdbeafe,
    colors: [0x60a5fa, 0x7aa7f0, 0x93c5fd, 0x5b8def, 0x86b6f5],
    poems: [
      ["Far, But Not Lost", "Distance is only geography.\nIt has never once\nmeasured love correctly."],
      ["Blue Hour", "After sunset, before night,\nthe world turns blue\nand forgives everything."],
      ["The River Remembers", "Every river remembers\nthe mountain it came from.\nSo will you."],
      ["Hope, Practised Daily", "Hope is not a mood.\nIt is a practice,\nlike watering."],
      ["Waiting Well", "Waiting is not empty time.\nBluebells spend it\nbecoming blue."],
      ["Sky in a Cup", "Drink the morning slowly.\nThere is more sky\nwhere that came from."],
      ["Tomorrow, Blue and Kind", "Tomorrow is already\nputting on its blue coat\nand walking toward you."],
      ["Hold On, Gently", "Hold on —\nbut gently.\nEven hope bruises when gripped."]
    ] }
];

/** The one hidden golden flower's poem. */
export const GOLDEN_POEM: Poem = ["The One Golden Flower",
  "You found the flower\nthat believed in you first.\nKeep going —\nthe whole garden is rooting for you."];
