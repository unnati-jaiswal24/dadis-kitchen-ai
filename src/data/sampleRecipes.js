/**
 * Sample / Demo recipes for Dadi's Kitchen AI (Phase 1 Prototype).
 * All entries here are pre-seeded demo data for illustration only.
 * None have been verified by a backend or family reviewer yet.
 */

export const SAMPLE_RECIPES = [
  {
    id: 'demo-gajar-halwa',
    title: 'Dadi’s Winter Gajar ka Halwa',
    subtitle: 'Slow-reduced red winter carrots with full-cream milk, ghee, and cardamom',
    collection: 'Winter Warmers',
    region: 'Punjab',
    city: 'Amritsar',
    state: 'Punjab',
    coordinates: [74.8723, 31.634],
    prepTime: '20 min',
    cookTime: '1 hr 15 min',
    servings: '6 servings',
    storyteller: 'Kamla Devi (Demo Entry)',
    recordedAt: '2026-12-10',
    image: '/images/gajar-halwa.jpg',
    audioUrl: null,
    isDemo: true,
    verificationStatus: 'unverified_demo',
    verificationLabel: 'Demo Data — Not Verified',
    transcript:
      'In winter, when the deep red carrots arrive, grate about one kilo finely. Put them in a heavy brass kadhai with a good spoon of desi ghee and cook till the raw smell fades. Pour in full-cream milk—enough to just cover them—and let it reduce patiently on low flame. Add sugar to taste, a generous pinch of crushed green cardamom, and roasted cashews and pistachios at the end.',
    ingredients: [
      { item: 'Red winter carrots (grated)', amount: '1 kg', note: 'Delhi/desi carrots preferred' },
      { item: 'Full-cream milk', amount: '750 ml', note: 'Room temperature' },
      { item: 'Desi ghee', amount: '4 tbsp', note: 'Divided' },
      { item: 'Sugar', amount: '¾ cup', note: 'Adjust by carrot sweetness' },
      { item: 'Green cardamom powder', amount: '1 tsp', note: 'Freshly pounded' },
      { item: 'Khoya (mawa), crumbled', amount: '150 g', note: 'Optional for richness' },
      { item: 'Pistachios & almonds, slivered', amount: '⅓ cup', note: 'Lightly roasted' },
    ],
    steps: [
      {
        title: 'Warm the carrots in ghee',
        instruction:
          'Heat 2 tablespoons of desi ghee in a heavy-bottomed kadhai over medium heat. Add the grated carrots and sauté for 8–10 minutes until they turn glossy and slightly soft.',
      },
      {
        title: 'Simmer slowly in milk',
        instruction:
          'Pour in the full-cream milk and bring to a gentle boil. Lower the flame and simmer uncovered, stirring every few minutes, until the milk almost completely evaporates (about 45 minutes).',
      },
      {
        title: 'Sweeten and enrich',
        instruction:
          'Stir in the sugar and cook another 12–15 minutes until the released moisture dries up again. Fold in the remaining ghee and crumbled khoya, stirring continuously.',
      },
      {
        title: 'Finish with aromatics',
        instruction:
          'Turn off the heat and mix in freshly crushed cardamom and roasted nuts. Serve warm with a few strands of saffron on top.',
      },
    ],
    tips: [
      'Always use a heavy-bottomed brass or cast-iron kadhai so the milk reduces without scorching.',
      'Resist rushing with high heat—slow reduction caramelizes the natural sugars in red carrots.',
      'If the carrots are very sweet, start with half a cup of sugar and taste before adding more.',
    ],
    andaazClarifications: [
      {
        phrase: '"a good spoon of desi ghee"',
        question: 'Did Dadi use a tablespoon for serving, or a standard eating spoon?',
        resolvedAnswer: 'Assumed ~1½ tbsp per spoon (demo estimate — awaiting confirmation).',
      },
      {
        phrase: '"cook till the raw smell fades"',
        question: 'Roughly how many minutes does this take on your stove?',
        resolvedAnswer: 'Estimated 8–10 minutes on medium heat until glistening.',
      },
    ],
  },
  {
    id: 'demo-sarson-saag',
    title: 'Sarson da Saag & Makki di Roti',
    subtitle: 'Hand-pounded mustard greens simmered with bathua, ginger, and white makkhan',
    collection: 'Heirloom Classics',
    region: 'Punjab',
    city: 'Ludhiana',
    state: 'Punjab',
    coordinates: [75.8573, 30.901],
    prepTime: '35 min',
    cookTime: '1 hr 30 min',
    servings: '4 servings',
    storyteller: 'Harpreet Kaur (Demo Entry)',
    recordedAt: '2026-12-08',
    image: '/images/sarson-saag.jpg',
    audioUrl: null,
    isDemo: true,
    verificationStatus: 'unverified_demo',
    verificationLabel: 'Demo Data — Not Verified',
    transcript:
      'Take two bunches of mustard leaves, half of bathua, and a little spinach to soften the bitterness. Wash three times and boil with ginger, green chillies, and salt until silky. Mash it with a wooden madhani while dusting in two spoons of maize flour. Finish with a golden tadka of desi ghee, garlic, and hing, and serve with homemade white butter.',
    ingredients: [
      { item: 'Mustard greens (sarson)', amount: '500 g', note: 'Tender stems included' },
      { item: 'Bathua leaves', amount: '200 g', note: 'Adds earthy warmth' },
      { item: 'Spinach leaves (palak)', amount: '150 g', note: 'Balances bitterness' },
      { item: 'Maize flour (makki atta)', amount: '2 tbsp', note: 'For binding' },
      { item: 'Ginger, finely chopped', amount: '2 inches', note: 'Plus extra for garnish' },
      { item: 'Garlic cloves, sliced', amount: '6–8 cloves', note: 'For tadka' },
      { item: 'Green chillies', amount: '2–3', note: 'To taste' },
      { item: 'Desi ghee & white makkhan', amount: '3 tbsp + dollop', note: 'To finish' },
    ],
    steps: [
      {
        title: 'Clean and blanch the greens',
        instruction:
          'Wash the mustard, bathua, and spinach thoroughly. Coarsely chop and simmer in a heavy pot with 1 cup water, half the ginger, green chillies, and salt for 45–50 minutes until very tender.',
      },
      {
        title: 'Hand-mash with maize flour',
        instruction:
          'Mash the cooked greens with a wooden churner (madhani) to keep a rustic texture. Sprinkle in the makki atta gradually while stirring over low heat for 15 minutes so it cooks through.',
      },
      {
        title: 'Prepare the golden tadka',
        instruction:
          'In a separate pan, heat desi ghee and gently brown the sliced garlic, remaining ginger, and a pinch of hing. Pour directly over the simmering saag.',
      },
      {
        title: 'Serve with warmth',
        instruction:
          'Top generously with homemade white makkhan and serve alongside hot Makki di Roti and a small piece of jaggery.',
      },
    ],
    tips: [
      'Avoid using a high-speed blender—hand-mashing preserves the authentic velvety-coarse texture.',
      'Leftover saag tastes even deeper the next morning once the garlic tadka has rested.',
    ],
    andaazClarifications: [
      {
        phrase: '"a little spinach to soften the bitterness"',
        question: 'What ratio of spinach to mustard leaves does your family prefer?',
        resolvedAnswer: 'Using ~1:3 ratio (150 g spinach to 500 g sarson) as a starting point.',
      },
    ],
  },
  {
    id: 'demo-masala-chai',
    title: 'Kulhad Adrak Elaichi Chai',
    subtitle: 'Crushed ginger, pounded green cardamom, and Assam tea steeped to perfection',
    collection: 'Evening Rituals',
    region: 'North India',
    city: 'Varanasi',
    state: 'Uttar Pradesh',
    coordinates: [82.9739, 25.3176],
    prepTime: '5 min',
    cookTime: '10 min',
    servings: '2 cups',
    storyteller: 'Nani’s Notebook (Demo Entry)',
    recordedAt: '2026-12-12',
    image: '/images/masala-chai.jpg',
    audioUrl: null,
    isDemo: true,
    verificationStatus: 'unverified_demo',
    verificationLabel: 'Demo Data — Not Verified',
    transcript:
      'Put one cup of water to boil with freshly pounded ginger and two cracked green cardamoms—never cut the ginger, always crush it in the mortar. Once the water smells sharp and fragrant, add Assam tea leaves and let it roll. Pour in milk and sugar, and let it rise twice on medium flame before pouring into warm clay kulhads.',
    ingredients: [
      { item: 'Water', amount: '1 cup', note: 'Filtered' },
      { item: 'Full-cream milk', amount: '1 cup', note: 'Room temperature' },
      { item: 'Fresh ginger', amount: '1 inch piece', note: 'Crushed in mortar' },
      { item: 'Green cardamom pods', amount: '2–3 pods', note: 'Lightly cracked' },
      { item: 'Assam CTC tea leaves', amount: '2 tsp', note: 'Strong & malty' },
      { item: 'Sugar', amount: '2 tsp', note: 'Adjust to taste' },
    ],
    steps: [
      {
        title: 'Infuse the water',
        instruction:
          'Bring water, crushed ginger, and cracked cardamom pods to a rolling boil for 2 minutes until intensely aromatic.',
      },
      {
        title: 'Steep the tea leaves',
        instruction:
          'Add Assam tea leaves and simmer on low-medium flame for 1–2 minutes until the liquor turns deep amber.',
      },
      {
        title: 'Simmer with milk',
        instruction:
          'Pour in the milk and sugar. Allow the chai to rise twice, lowering the flame between rises to aerate the tea gently.',
      },
      {
        title: 'Strain and serve',
        instruction:
          'Strain immediately into warmed clay kulhads and serve while fragrant.',
      },
    ],
    tips: [
      'Always crush ginger with a mortar and pestle so the essential juices release directly into the water.',
      'Adding tea leaves before milk prevents the milk from curdling when using fresh ginger.',
    ],
    andaazClarifications: [
      {
        phrase: '"let it rise twice"',
        question: 'How long should the chai simmer between the first and second rise?',
        resolvedAnswer: 'About 45–60 seconds on low flame for a balanced strength.',
      },
    ],
  },
];

export const COLLECTIONS = [
  'All Collections',
  'Winter Warmers',
  'Heirloom Classics',
  'Evening Rituals',
];
