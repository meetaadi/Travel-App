export const destinations = [
  { name: 'Kyoto', country: 'Japan', tag: 'A slower kind of magic', img: 'photo-1493976040374-85c8e12f0c0e', temperature: '18°' },
  { name: 'Marrakech', country: 'Morocco', tag: 'Follow the color', img: 'photo-1597212618440-806262de4f6b', temperature: '27°' },
  { name: 'Lisbon', country: 'Portugal', tag: 'The long way home', img: 'photo-1555881400-74d7acaacd8b', temperature: '21°' },
  { name: 'Cappadocia', country: 'Türkiye', tag: 'Above the ordinary', img: 'photo-1570939274717-7eda259b50ed', temperature: '16°' },
];
export const people = [
  { name: 'Olivia Rhye', handle: '@oliviaexplores', avatar: 'photo-1534528741775-53994a69daeb', place: 'Kyoto, Japan', time: '2 hours ago', title: 'A morning that asked us to slow down.', text: 'We took the tiny lane behind the tea house and found our favorite hour of the whole trip. No map, no rush. Just the sound of the city waking up.', img: 'photo-1478436127897-769e1b3f0f36', likes: '248', comments: '18', tag: 'Culture' },
  { name: 'Alex Morgan', handle: '@alexgoesplaces', avatar: 'photo-1500648767791-00dcc994a43e', place: 'Amalfi Coast, Italy', time: 'Yesterday', title: 'The path less taken, very much worth it.', text: 'Six kilometres above the coast. Pack water, wear the good shoes, leave room for a long lunch.', img: 'photo-1533104816931-20fa691ff6ca', likes: '182', comments: '12', tag: 'Outdoors' },
];
export const plans = [
  { name: 'A day through old Kyoto', location: 'Kyoto, Japan', date: 'OCT 08 — OCT 12', distance: '12.4 km', duration: '5 days', tripType: 'Vacay', stops: '6 stops', img: 'photo-1493976040374-85c8e12f0c0e', color: 'mint' },
  { name: 'Coastal paths & little cafés', location: 'Amalfi Coast, Italy', date: 'SEP 14 — SEP 18', distance: '8.2 km', duration: '4 days', tripType: 'Long weekend', stops: '4 stops', img: 'photo-1533104816931-20fa691ff6ca', color: 'peach' },
];
export const imageUrl = (id, width = 900) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;
