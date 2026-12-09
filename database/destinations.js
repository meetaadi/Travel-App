// Simulated discovery catalog: fifteen traveler-focused cities or regions per country.
export const destinationCities = {
  JP: ['Tokyo','Kyoto','Osaka','Nara','Hiroshima','Sapporo','Fukuoka','Kanazawa','Kobe','Yokohama','Nagasaki','Hakone','Okinawa City','Takayama','Nikko'],
  TH: ['Bangkok','Chiang Mai','Phuket','Pattaya','Krabi','Ayutthaya','Chiang Rai','Koh Samui','Hua Hin','Sukhothai','Kanchanaburi','Pai','Koh Tao','Hat Yai','Udon Thani'],
  ID: ['Denpasar','Jakarta','Yogyakarta','Bandung','Surabaya','Mataram','Medan','Makassar','Labuan Bajo','Ubud','Semarang','Malang','Batam','Palembang','Manado'],
  IN: ['Delhi','Mumbai','Jaipur','Agra','Varanasi','Udaipur','Kochi','Panaji','Chennai','Kolkata','Hyderabad','Bengaluru','Amritsar','Shimla','Srinagar'],
  VN: ['Hanoi','Ho Chi Minh City','Da Nang','Hoi An','Hue','Ha Long','Nha Trang','Sapa','Phu Quoc','Can Tho','Ninh Binh','Da Lat','Quy Nhon','Vung Tau','Phong Nha'],
  MY: ['Kuala Lumpur','George Town','Langkawi','Malacca City','Johor Bahru','Kota Kinabalu','Kuching','Ipoh','Cameron Highlands','Kuala Terengganu','Perhentian Islands','Sandakan','Putrajaya','Kuantan','Miri'],
  PH: ['Manila','Cebu City','Boracay','Puerto Princesa','El Nido','Baguio','Tagbilaran','Davao City','General Luna','Vigan','Iloilo City','Dumaguete','Coron','Angeles City','Zamboanga City'],
  KR: ['Seoul','Busan','Jeju City','Incheon','Gyeongju','Jeonju','Sokcho','Gangneung','Suwon','Daegu','Daejeon','Andong','Tongyeong','Mokpo','Chuncheon'],
  CN: ['Beijing','Shanghai','Xi’an','Chengdu','Guangzhou','Shenzhen','Hangzhou','Suzhou','Guilin','Chongqing','Nanjing','Lhasa','Kunming','Harbin','Qingdao'],
  TR: ['Istanbul','Ankara','Izmir','Antalya','Göreme','Bodrum','Pamukkale','Selçuk','Konya','Bursa','Trabzon','Fethiye','Gaziantep','Mardin','Çanakkale'],
  IT: ['Rome','Florence','Venice','Milan','Naples','Bologna','Verona','Turin','Palermo','Pisa','Siena','Bari','Genoa','Lecce','Catania'],
  FR: ['Paris','Nice','Lyon','Marseille','Bordeaux','Strasbourg','Toulouse','Cannes','Lille','Nantes','Avignon','Colmar','Montpellier','Annecy','Chamonix'],
  ES: ['Madrid','Barcelona','Seville','Valencia','Granada','Malaga','Bilbao','San Sebastián','Cordoba','Toledo','Palma','Zaragoza','Salamanca','Alicante','Santiago de Compostela'],
  GR: ['Athens','Thessaloniki','Fira','Mykonos','Heraklion','Rhodes','Corfu','Kalambaka','Nafplio','Naxos','Parikia','Chania','Delphi','Hydra','Zakynthos'],
  PT: ['Lisbon','Porto','Sintra','Faro','Funchal','Coimbra','Évora','Braga','Lagos','Aveiro','Guimarães','Ponta Delgada','Cascais','Óbidos','Viseu'],
  US: ['New York City','Los Angeles','San Francisco','Chicago','Miami','Las Vegas','New Orleans','Boston','Washington, DC','Seattle','Honolulu','Orlando','Nashville','San Diego','Charleston'],
  MX: ['Mexico City','Cancun','Oaxaca City','Playa del Carmen','Tulum','Guadalajara','Merida','Puerto Vallarta','San Miguel de Allende','Puebla','Guanajuato','Cabo San Lucas','Monterrey','Querétaro','Mexico City Historic Centre'],
  BR: ['Rio de Janeiro','São Paulo','Salvador','Florianópolis','Foz do Iguaçu','Brasília','Recife','Manaus','Paraty','Ouro Preto','Fortaleza','Natal','Curitiba','Porto Alegre','Fernando de Noronha'],
  EG: ['Cairo','Luxor','Aswan','Alexandria','Giza','Sharm el-Sheikh','Hurghada','Dahab','Siwa Oasis','Port Said','Abu Simbel','Marsa Alam','El Gouna','Minya','Taba'],
  MA: ['Marrakech','Fez','Casablanca','Chefchaouen','Rabat','Essaouira','Tangier','Agadir','Meknes','Ouarzazate','Merzouga','Tetouan','Taroudant','Ifrane','El Jadida'],
};

export const destinationCountries = [
  ['JP','Japan'],['TH','Thailand'],['ID','Indonesia'],['IN','India'],['VN','Vietnam'],['MY','Malaysia'],['PH','Philippines'],['KR','South Korea'],['CN','China'],['TR','Türkiye'],['IT','Italy'],['FR','France'],['ES','Spain'],['GR','Greece'],['PT','Portugal'],['US','United States'],['MX','Mexico'],['BR','Brazil'],['EG','Egypt'],['MA','Morocco'],
];

const slugify = value => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const destinations = destinationCountries.flatMap(([code,country]) => destinationCities[code].map(city => ({
  slug: `${slugify(city)}-${code.toLowerCase()}`,
  name: city,
  country,
  countryCode: code,
  summary: `Traveler notes and trip ideas for ${city}, ${country}.`,
  historyNotes: `A starter guide for collecting traveler-verified history and local context about ${city}.`,
  cultureNotes: `Add respectful, first-hand notes about local customs and everyday life in ${city}.`,
  foodNotes: `Share dishes, markets, and food spots travelers recommend in ${city}.`,
  travelTips: `Check current local transit, opening hours, and seasonal guidance before visiting.`,
  imageRef: 'photo-1500530855697-b586d89ba3ee',
})));
