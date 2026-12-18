/** Asking to buy or find something for sale; "buyer" (a crop buyer) and selling are other pages. */
const SHOPPING =
  /\b(buy|buying|purchase|for sale|on sale|kharid(na|ne|un|u)?|chahiye|chaiye)\b|खरीद(?!ार)|ख़रीद(?!ार)|चाहिए|ਖਰੀਦ(?!ਦਾਰ)|ਚਾਹੀਦ/i;
const SELLING = /\b(sell|selling)\b|बेच|ਵੇਚ/i;
export const isShopping = (q: string) => SHOPPING.test(q) && !SELLING.test(q);
