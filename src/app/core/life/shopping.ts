/** Where something is found in a shop. The first match wins, so "peanut butter" is not dairy. */
const WHERE: [RegExp, string][] = [
  [/(peanut|almond|nut|seed) butter|coconut milk|dried|dates|raisin|prune|hummus|tomato puree|buttermilk powder/, 'Kitchen'],
  [/milk|curd|paneer|butter|cheese|cream|\beggs?\b|ghee|khoya/, 'Dairy'],
  [/onion|tomato|potato|spinach|palak|banana|apple|fruit|vegetable|carrot|lemon|\blime|ginger|garlic|chill|coriander|mango|\bbeans\b|gobi|cauliflower|cucumber|peas\b|cabbage|guava|papaya|melon\b|mint|pomegranate|\bpears?\b|orange|berries|grape|peach|kiwi|salad|methi|bhindi|lauki|brinjal|capsicum|corn\b|beetroot|pumpkin$|coconut$|curry leaves|herbs|mushroom/, 'Vegetables and fruit'],
  [/dal\b|rice|atta|flour|oil|salt|sugar|masala|\btea\b|coffee|bread|poha|oats|spice|noodle|biscuit|seed|almond|cashew|walnut|pistachio|pecan|hazelnut|peanut|makhana|chana|chickpea|rajma|lentil|moong|besan|rava|suji|ragi|millet|bajra|jowar|dalia|quinoa|couscous|sabudana|vermicelli|batter|tahini|jaggery|cinnamon|cardamom|cumin|mustard|tamarind|kokum|soy|soya|tofu|wrap|roti|pav\b|papad|stock|sprout|coconut|flakes/, 'Kitchen'],
  [/soap|liquid|detergent|tissue|bulb|broom|cleaner|shampoo|toothpaste|bag/, 'Household'],
]; // prettier-ignore

export const aisleFor = (title: string): string =>
  WHERE.find(([words]) => words.test(title.toLowerCase()))?.[1] ?? 'Other';
