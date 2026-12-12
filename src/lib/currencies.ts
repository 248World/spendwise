/**
 * Currencies a person can hold accounts in: the current ISO 4217 list for countries and territories.
 * Withdrawn codes are left out (BGN since the euro replaced it in January 2026, ANG, HRK, SLL, ZWL, CUC).
 * The third value is the number of decimal places (ISO "minor units"); it defaults to 2.
 * The database seeds the same list; a database test fails if the two ever drift apart.
 */
const RAW: ReadonlyArray<readonly [string, string, number?]> = [
  ["AED", "UAE dirham"], ["AFN", "Afghan afghani"], ["ALL", "Albanian lek"], ["AMD", "Armenian dram"],
  ["AOA", "Angolan kwanza"], ["ARS", "Argentine peso"], ["AUD", "Australian dollar"], ["AWG", "Aruban florin"],
  ["AZN", "Azerbaijani manat"], ["BAM", "Bosnia and Herzegovina convertible mark"], ["BBD", "Barbadian dollar"],
  ["BDT", "Bangladeshi taka"], ["BHD", "Bahraini dinar", 3], ["BIF", "Burundian franc", 0], ["BMD", "Bermudian dollar"],
  ["BND", "Brunei dollar"], ["BOB", "Bolivian boliviano"], ["BRL", "Brazilian real"], ["BSD", "Bahamian dollar"],
  ["BTN", "Bhutanese ngultrum"], ["BWP", "Botswana pula"], ["BYN", "Belarusian ruble"], ["BZD", "Belize dollar"],
  ["CAD", "Canadian dollar"], ["CDF", "Congolese franc"], ["CHF", "Swiss franc"], ["CLP", "Chilean peso", 0],
  ["CNY", "Chinese yuan"], ["COP", "Colombian peso"], ["CRC", "Costa Rican colón"], ["CUP", "Cuban peso"],
  ["CVE", "Cape Verdean escudo"], ["CZK", "Czech koruna"], ["DJF", "Djiboutian franc", 0], ["DKK", "Danish krone"],
  ["DOP", "Dominican peso"], ["DZD", "Algerian dinar"], ["EGP", "Egyptian pound"], ["ERN", "Eritrean nakfa"],
  ["ETB", "Ethiopian birr"], ["EUR", "Euro"], ["FJD", "Fijian dollar"], ["FKP", "Falkland Islands pound"],
  ["GBP", "Pound sterling"], ["GEL", "Georgian lari"], ["GHS", "Ghanaian cedi"], ["GIP", "Gibraltar pound"],
  ["GMD", "Gambian dalasi"], ["GNF", "Guinean franc", 0], ["GTQ", "Guatemalan quetzal"], ["GYD", "Guyanese dollar"],
  ["HKD", "Hong Kong dollar"], ["HNL", "Honduran lempira"], ["HTG", "Haitian gourde"], ["HUF", "Hungarian forint"],
  ["IDR", "Indonesian rupiah"], ["ILS", "Israeli new shekel"], ["INR", "Indian rupee"], ["IQD", "Iraqi dinar", 3],
  ["IRR", "Iranian rial"], ["ISK", "Icelandic króna", 0], ["JMD", "Jamaican dollar"], ["JOD", "Jordanian dinar", 3],
  ["JPY", "Japanese yen", 0], ["KES", "Kenyan shilling"], ["KGS", "Kyrgyzstani som"], ["KHR", "Cambodian riel"],
  ["KMF", "Comorian franc", 0], ["KPW", "North Korean won"], ["KRW", "South Korean won", 0], ["KWD", "Kuwaiti dinar", 3],
  ["KYD", "Cayman Islands dollar"], ["KZT", "Kazakhstani tenge"], ["LAK", "Lao kip"], ["LBP", "Lebanese pound"],
  ["LKR", "Sri Lankan rupee"], ["LRD", "Liberian dollar"], ["LSL", "Lesotho loti"], ["LYD", "Libyan dinar", 3],
  ["MAD", "Moroccan dirham"], ["MDL", "Moldovan leu"], ["MGA", "Malagasy ariary"], ["MKD", "Macedonian denar"],
  ["MMK", "Myanmar kyat"], ["MNT", "Mongolian tögrög"], ["MOP", "Macanese pataca"], ["MRU", "Mauritanian ouguiya"],
  ["MUR", "Mauritian rupee"], ["MVR", "Maldivian rufiyaa"], ["MWK", "Malawian kwacha"], ["MXN", "Mexican peso"],
  ["MYR", "Malaysian ringgit"], ["MZN", "Mozambican metical"], ["NAD", "Namibian dollar"], ["NGN", "Nigerian naira"],
  ["NIO", "Nicaraguan córdoba"], ["NOK", "Norwegian krone"], ["NPR", "Nepalese rupee"], ["NZD", "New Zealand dollar"],
  ["OMR", "Omani rial", 3], ["PAB", "Panamanian balboa"], ["PEN", "Peruvian sol"], ["PGK", "Papua New Guinean kina"],
  ["PHP", "Philippine peso"], ["PKR", "Pakistani rupee"], ["PLN", "Polish złoty"], ["PYG", "Paraguayan guaraní", 0],
  ["QAR", "Qatari riyal"], ["RON", "Romanian leu"], ["RSD", "Serbian dinar"], ["RUB", "Russian ruble"],
  ["RWF", "Rwandan franc", 0], ["SAR", "Saudi riyal"], ["SBD", "Solomon Islands dollar"], ["SCR", "Seychellois rupee"],
  ["SDG", "Sudanese pound"], ["SEK", "Swedish krona"], ["SGD", "Singapore dollar"], ["SHP", "Saint Helena pound"],
  ["SLE", "Sierra Leonean leone"], ["SOS", "Somali shilling"], ["SRD", "Surinamese dollar"], ["SSP", "South Sudanese pound"],
  ["STN", "São Tomé and Príncipe dobra"], ["SVC", "Salvadoran colón"], ["SYP", "Syrian pound"], ["SZL", "Swazi lilangeni"],
  ["THB", "Thai baht"], ["TJS", "Tajikistani somoni"], ["TMT", "Turkmenistan manat"], ["TND", "Tunisian dinar", 3],
  ["TOP", "Tongan paʻanga"], ["TRY", "Turkish lira"], ["TTD", "Trinidad and Tobago dollar"], ["TWD", "New Taiwan dollar"],
  ["TZS", "Tanzanian shilling"], ["UAH", "Ukrainian hryvnia"], ["UGX", "Ugandan shilling", 0], ["USD", "United States dollar"],
  ["UYU", "Uruguayan peso"], ["UZS", "Uzbekistani soʻm"], ["VES", "Venezuelan bolívar"], ["VND", "Vietnamese đồng", 0],
  ["VUV", "Vanuatu vatu", 0], ["WST", "Samoan tālā"], ["XAF", "Central African CFA franc", 0], ["XCD", "East Caribbean dollar"],
  ["XCG", "Caribbean guilder"], ["XOF", "West African CFA franc", 0], ["XPF", "CFP franc", 0], ["YER", "Yemeni rial"],
  ["ZAR", "South African rand"], ["ZMW", "Zambian kwacha"], ["ZWG", "Zimbabwe Gold"],
];

export interface Currency { code: string; name: string; minorUnits: number }

export const CURRENCIES: readonly Currency[] = RAW.map(([code, name, minor = 2]) => ({ code, name, minorUnits: minor }));
const BY_CODE = new Map(CURRENCIES.map((c) => [c.code, c]));

export function isSupportedCurrency(code: unknown): code is string {
  return typeof code === "string" && BY_CODE.has(code);
}

/** Decimal places for a currency (for example 0 for JPY, 2 for MAD, 3 for KWD). Throws for unknown codes. */
export function currencyDecimals(code: string): number {
  const c = BY_CODE.get(code.toUpperCase());
  if (!c) throw new Error(`Unsupported currency: ${code}`);
  return c.minorUnits;
}

export function currencyName(code: string): string {
  return BY_CODE.get(code)?.name ?? code;
}

/** Shown first in pickers, before the full A to Z list. */
export const COMMON_CURRENCIES = ["MAD", "EUR", "USD", "GBP", "AED", "SAR", "CAD", "CHF", "TRY", "EGP", "DZD", "TND", "JPY", "CNY"] as const;
