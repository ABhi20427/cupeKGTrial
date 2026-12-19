# services/chatbot_service.py
"""Heritage guide chatbot.

Every answer is built from the site records in the knowledge graph (history,
legends, opening hours, best months, closed days, coordinates). A question is
handled in three steps:

1. Work out which site(s) or city it is about: names, aliases, misspellings,
   and "it"/"there" follow-ups that point back to the last site discussed.
2. Work out what is being asked (opening hours, best season, how to get there,
   who built it, a trip plan, ...).
3. Answer from the data, or say plainly what the data does not cover.

Anything that matches neither a site nor a question type falls back to TF-IDF
retrieval over the site texts, then to a short list of general FAQs.
"""

import difflib
import math
import re
from collections import OrderedDict

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

MAX_SESSIONS = 500
MAX_HISTORY = 20

WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july',
          'august', 'september', 'october', 'november', 'december']
MONTH_ABBR = [m[:3].title() for m in MONTHS]

# Road travel in India: straight-line distance understates real routes.
ROAD_FACTOR = 1.3
ROAD_SPEED_KMH = 50
OWN_TRAVEL_DAY_HOURS = 5  # longer legs get a day of their own (same rule as the trip panel)

# Sites big enough to fill two days.
SPRAWLING_SITES = {'taj-mahal', 'varanasi', 'hampi', 'jaipur', 'udaipur', 'khajuraho',
                   'sundarbans', 'kaziranga'}

# Major cities, used for "from Delhi", "near Hyderabad" and "nearest city" answers.
CITIES = {
    'delhi': (28.6139, 77.2090), 'new delhi': (28.6139, 77.2090), 'agra': (27.1767, 78.0081),
    'jaipur': (26.9124, 75.7873), 'mumbai': (19.0760, 72.8777), 'bombay': (19.0760, 72.8777),
    'bengaluru': (12.9716, 77.5946), 'bangalore': (12.9716, 77.5946),
    'chennai': (13.0827, 80.2707), 'madras': (13.0827, 80.2707),
    'kolkata': (22.5726, 88.3639), 'calcutta': (22.5726, 88.3639),
    'hyderabad': (17.3850, 78.4867), 'pune': (18.5204, 73.8567),
    'ahmedabad': (23.0225, 72.5714), 'kochi': (9.9312, 76.2673), 'cochin': (9.9312, 76.2673),
    'bhubaneswar': (20.2961, 85.8245), 'patna': (25.5941, 85.1376),
    'lucknow': (26.8467, 80.9462), 'varanasi': (25.3176, 82.9739),
    'amritsar': (31.6340, 74.8723), 'goa': (15.4909, 73.8278), 'panaji': (15.4909, 73.8278),
    'aurangabad': (19.8762, 75.3433), 'mysuru': (12.2958, 76.6394), 'mysore': (12.2958, 76.6394),
    'madurai': (9.9252, 78.1198), 'bhopal': (23.2599, 77.4126), 'udaipur': (24.5854, 73.7125),
    'guwahati': (26.1445, 91.7362), 'chandigarh': (30.7333, 76.7794), 'gaya': (24.7914, 85.0002),
    'thiruvananthapuram': (8.5241, 76.9366), 'trivandrum': (8.5241, 76.9366),
    'coimbatore': (11.0168, 76.9558), 'indore': (22.7196, 75.8577),
}
CITY_DISPLAY = {'new delhi': 'New Delhi', 'bengaluru': 'Bengaluru', 'bangalore': 'Bengaluru',
                'mysuru': 'Mysuru', 'mysore': 'Mysuru', 'thiruvananthapuram': 'Thiruvananthapuram',
                'trivandrum': 'Thiruvananthapuram', 'bombay': 'Mumbai', 'madras': 'Chennai',
                'calcutta': 'Kolkata', 'cochin': 'Kochi', 'panaji': 'Goa'}
CITY_RADIUS_KM = 30

# Extra names people use for sites, beyond the names in the data.
SITE_ALIASES = {
    'sun temple': 'konark', 'konark sun temple': 'konark', 'meenakshi': 'madurai',
    'mahabodhi': 'bodh-gaya', 'bodhgaya': 'bodh-gaya', 'brihadeeswarar': 'thanjavur',
    'brihadeshwara': 'thanjavur', 'brihadisvara': 'thanjavur', 'big temple': 'thanjavur',
    'tanjore': 'thanjavur', 'jagannath': 'puri', 'harmandir': 'golden-temple',
    'hawa mahal': 'jaipur', 'amber fort': 'jaipur', 'amer fort': 'jaipur', 'pink city': 'jaipur',
    'shore temple': 'mahabalipuram', 'mamallapuram': 'mahabalipuram', 'kashi': 'varanasi',
    'benares': 'varanasi', 'banaras': 'varanasi', 'tirumala': 'tirupati',
    'qutb minar': 'qutub-minar', 'qutab minar': 'qutub-minar', 'qutub': 'qutub-minar',
    'vittala': 'hampi', 'virupaksha': 'hampi', 'nataraja': 'chidambaram',
    'arunachala': 'thiruvannamalai', 'tiruvannamalai': 'thiruvannamalai', 'kanchi': 'kanchipuram',
    'rameswaram': 'rameshwaram', 'dwarka': 'dwarkadhish', 'golghar': 'patna-golghar',
    'bom jesus': 'goa-churches', 'old goa': 'goa-churches', 'lal qila': 'red-fort',
    'humayun tomb': 'humayuns-tomb', 'humayun': 'humayuns-tomb', 'patan stepwell': 'rani-ki-vav',
    'chittor': 'chittorgarh', 'golden fort': 'jaisalmer', 'sonar quila': 'jaisalmer',
    'city of lakes': 'udaipur', 'black pagoda': 'konark', 'nalanda university': 'nalanda',
    'victoria memorial': 'victoria-memorial', 'india gate': 'india-gate', 'red fort': 'red-fort',
    'lotus temple': 'lotus-temple', 'golden temple': 'golden-temple',
}
# Words too generic to stand alone as a site name.
GENERIC_WORDS = {'golden', 'red', 'lotus', 'india', 'victoria', 'birla', 'patna', 'temple',
                 'temples', 'fort', 'palace', 'caves', 'the', 'and', 'of', 'churches', 'national',
                 'park', 'gate', 'tomb', 'memorial', 'mandir', 'city', 'site', 'sites'}
SUFFIXES = ['national park', 'temples', 'temple', 'caves', 'fort', 'palace', 'stupa']

# Themes a question can ask about, and the words that mark a site as belonging to one.
THEMES = {
    'Mughal': ['mughal'],
    'Buddhist': ['buddhis', 'buddha', 'stupa', 'mahabodhi'],
    'Jain': ['jain'],
    'Sikh': ['sikh', 'gurdwara'],
    'Christian': ['church', 'catholic', 'christian'],
    'Islamic': ['islamic', 'mosque', 'sultanate', 'qutb shahi'],
    'temple': ['temple'],
    'fort': ['fort', 'citadel'],
    'palace': ['palace'],
    'cave': ['cave', 'rock-cut', 'rock cut'],
    'UNESCO': ['unesco'],
    'colonial': ['colonial', 'british', 'portuguese'],
    'Rajput': ['rajput', 'mewar'],
    'Chola': ['chola'],
    'Pallava': ['pallava'],
    'Chalukya': ['chalukya'],
    'Vijayanagara': ['vijayanagara'],
    'Hoysala': ['hoysala'],
    'Mauryan': ['maurya', 'ashoka'],
    'Gupta': ['gupta'],
    'Kakatiya': ['kakatiya'],
    'Qutb Shahi': ['qutb shahi'],
    'Delhi Sultanate': ['sultanate'],
    'Dravidian': ['dravidian'],
    'pilgrimage': ['pilgrimage', 'char dham', 'jyotirlinga', 'sapta puri'],
    'nature': ['natural', 'wildlife', 'tiger', 'rhino', 'mangrove'],
    'Hindu': ['hindu', 'shiva', 'vishnu', 'krishna'],
}
# How a theme is spotted in a question (word stems; matched at word starts).
THEME_TRIGGERS = {
    'Mughal': ['mughal'], 'Buddhist': ['buddhis', 'buddha'], 'Jain': ['jain'],
    'Sikh': ['sikh', 'gurdwara'], 'Christian': ['church', 'christian', 'catholic'],
    'Islamic': ['islamic', 'mosque'], 'temple': ['temple'], 'fort': ['fort'],
    'palace': ['palace'], 'cave': ['cave', 'rock cut', 'rock-cut'], 'UNESCO': ['unesco', 'world heritage'],
    'colonial': ['colonial', 'british'], 'Rajput': ['rajput'], 'Chola': ['chola'],
    'Pallava': ['pallava'], 'Chalukya': ['chalukya'], 'Vijayanagara': ['vijayanagar'],
    'Hoysala': ['hoysala'], 'Mauryan': ['maurya', 'ashoka'], 'Gupta': ['gupta'],
    'Kakatiya': ['kakatiya'], 'Qutb Shahi': ['qutb shahi'], 'Delhi Sultanate': ['sultanate'],
    'Dravidian': ['dravidian'], 'pilgrimage': ['pilgrim', 'char dham', 'jyotirling'],
    'nature': ['nature', 'natural', 'wildlife'], 'Hindu': ['hindu'],
}
STATES = ['karnataka', 'tamil nadu', 'rajasthan', 'gujarat', 'odisha', 'orissa', 'bihar', 'maharashtra',
          'telangana', 'andhra pradesh', 'kerala', 'madhya pradesh', 'uttar pradesh',
          'west bengal', 'bengal', 'assam', 'punjab', 'uttarakhand', 'goa']
STATE_ALIASES = {'orissa': 'odisha', 'bengal': 'west bengal'}
# The site records carry no state field, so it is kept here.
SITE_STATES = {
    'taj-mahal': 'uttar pradesh', 'varanasi': 'uttar pradesh', 'fatehpur-sikri': 'uttar pradesh',
    'sarnath': 'uttar pradesh', 'hampi': 'karnataka', 'mysore-palace': 'karnataka',
    'belur-halebidu': 'karnataka', 'badami': 'karnataka', 'pattadakal': 'karnataka',
    'khajuraho': 'madhya pradesh', 'sanchi-stupa': 'madhya pradesh', 'ajanta': 'maharashtra',
    'ellora': 'maharashtra', 'elephanta': 'maharashtra', 'golden-temple': 'punjab',
    'amritsar': 'punjab', 'goa-churches': 'goa', 'jaipur': 'rajasthan', 'udaipur': 'rajasthan',
    'chittorgarh': 'rajasthan', 'jaisalmer': 'rajasthan', 'bodh-gaya': 'bihar', 'nalanda': 'bihar',
    'patna-golghar': 'bihar', 'madurai': 'tamil nadu', 'mahabalipuram': 'tamil nadu',
    'thanjavur': 'tamil nadu', 'kanchipuram': 'tamil nadu', 'chidambaram': 'tamil nadu',
    'thiruvannamalai': 'tamil nadu', 'rameshwaram': 'tamil nadu', 'kanyakumari': 'tamil nadu',
    'konark': 'odisha', 'puri': 'odisha', 'rishikesh': 'uttarakhand', 'sundarbans': 'west bengal',
    'victoria-memorial': 'west bengal', 'warangal-fort': 'telangana', 'birla-mandir': 'telangana',
    'golconda': 'telangana', 'charminar': 'telangana', 'tirupati': 'andhra pradesh',
    'lepakshi': 'andhra pradesh', 'somnath': 'gujarat', 'dwarkadhish': 'gujarat',
    'rani-ki-vav': 'gujarat', 'kaziranga': 'assam', 'qutub-minar': 'delhi', 'red-fort': 'delhi',
    'humayuns-tomb': 'delhi', 'india-gate': 'delhi', 'lotus-temple': 'delhi',
}
GROUP_RADIUS_KM = 20  # sites this close are one stop on a trip
REGIONS = {  # rough boxes: (min lat, max lat, min lng, max lng)
    'south india': (8.0, 17.5, 72.0, 81.0),
    'north india': (26.0, 33.0, 73.0, 84.0),
    'east india': (19.0, 27.0, 84.0, 89.5),
    'west india': (18.0, 26.0, 68.0, 76.0),
    'central india': (21.0, 26.0, 76.0, 82.5),
    'northeast india': (24.0, 29.0, 89.5, 97.5),
}

# Travel notes for sites whose airports and stations are worth naming.
TRAVEL_NOTES = {
    'hampi': "• **By air**: Ballari (60 km) or Hubballi (143 km)\n• **By train**: Hosapete Junction, 12 km away, with trains from Bengaluru, Hyderabad and Goa\n• **Last stretch**: local bus, auto-rickshaw or taxi from Hosapete",
    'taj-mahal': "• **By air**: Agra airport (12 km) has few flights; Delhi (230 km) is better connected\n• **By train**: Agra Cantt and Agra Fort stations; the Gatimaan Express from Delhi takes under 2 hours\n• **By road**: 3 to 4 hours from Delhi on the Yamuna Expressway",
    'golden-temple': "• **By air**: Amritsar airport (11 km)\n• **By train**: Amritsar Junction, well connected to Delhi\n• **By road**: about 450 km from Delhi on NH44",
    'amritsar': "• **By air**: Amritsar airport (11 km)\n• **By train**: Amritsar Junction, well connected to Delhi\n• **By road**: about 450 km from Delhi on NH44",
    'jaipur': "• **By air**: Jaipur International Airport (13 km)\n• **By train**: Jaipur Junction, a major hub\n• **By road**: about 280 km from Delhi",
    'sundarbans': "• **By air**: Kolkata airport (about 100 km)\n• **By train**: Sealdah (Kolkata) to Canning\n• **Last stretch**: road to Godkhali, then boat. Organised tours from Kolkata handle permits",
    'belur-halebidu': "• **By air**: Mangaluru (160 km) or Bengaluru (220 km)\n• **By train**: Hassan station, 40 km from Belur\n• **Last stretch**: bus or taxi from Hassan to Belur (16 km apart from Halebidu)",
    'varanasi': "• **By air**: Lal Bahadur Shastri Airport (22 km)\n• **By train**: Varanasi Junction or Pt. Deen Dayal Upadhyaya (Mughal Sarai)\n• **Getting around**: auto-rickshaws, cycle-rickshaws and boats on the Ganga",
    'bodh-gaya': "• **By air**: Gaya airport (13 km); Patna (110 km) has more flights\n• **By train**: Gaya Junction (13 km)\n• **Last stretch**: bus, taxi or auto-rickshaw from Gaya",
    'ajanta': "• **By air**: Aurangabad (Chhatrapati Sambhajinagar), about 100 km\n• **By train**: Jalgaon (60 km) or Aurangabad\n• **Note**: park at the T-junction and take the eco-bus to the caves",
    'ellora': "• **By air**: Aurangabad (Chhatrapati Sambhajinagar), about 30 km\n• **By train**: Aurangabad station\n• **By road**: buses and taxis from Aurangabad",
    'konark': "• **By air**: Bhubaneswar (65 km)\n• **By train**: Puri (35 km) or Bhubaneswar\n• **By road**: the coastal Marine Drive from Puri is a lovely ride",
    'khajuraho': "• **By air**: Khajuraho airport (5 km), with seasonal flights from Delhi and Varanasi\n• **By train**: Khajuraho station; Jhansi (175 km) has more trains",
}

GENERAL_FAQS = [
    ("golden triangle delhi agra jaipur circuit",
     "The **Golden Triangle** links Delhi, Agra and Jaipur, roughly 200 to 280 km apart. In the knowledge graph that covers Red Fort, Qutub Minar, Humayun's Tomb, the Taj Mahal, Fatehpur Sikri and Jaipur. Five to seven days is comfortable."),
    ("buddhist circuit trail buddha life sites",
     "The **Buddhist circuit** follows the Buddha's life: Bodh Gaya (enlightenment), Sarnath (first sermon) and Nalanda (the great monastic university), with Sanchi and Ajanta further west for Mauryan and later Buddhist art."),
    ("best time to visit india season weather",
     "For most heritage sites, **October to March** is the most comfortable season. April to June is very hot on the plains, and the July to September monsoon suits rock-cut caves like Ajanta and Ellora, when the waterfalls run."),
    ("mughal architecture style features",
     "**Mughal architecture** (16th to 19th century) blends Persian, Timurid and Indian styles: bulbous domes, slender minarets, charbagh gardens and red sandstone with white marble inlay. See the Taj Mahal, Humayun's Tomb, Red Fort and Fatehpur Sikri."),
    ("dravidian temple architecture gopuram south india",
     "**Dravidian temples** are known for towering gateway towers (gopurams), pillared halls and tank-side courtyards. Thanjavur, Madurai, Kanchipuram and Chidambaram are some of the finest."),
    ("how to plan heritage trip india tips",
     "Pick a region so travel stays short, allow a day per major site (two for big ones like Hampi or Varanasi), and check closed days: the Taj Mahal shuts on Fridays and Ajanta on Mondays. Try **Plan a journey** for a dated, day-by-day plan."),
]

INTENT_PATTERNS = {
    'greeting': r'^\s*(hi+|hello|hey|namaste|greetings|good (morning|afternoon|evening))\b',
    'thanks': r'\b(thanks|thank you|thx|bye|goodbye|see you)\b',
    'help': r'\b(what can you do|help me|how do you work|what do you know)\b|^\s*help\s*$',
    'compare': r'\b(compare|comparison|versus|vs\.?|difference between|differences between)\b',
    'plan': r'\b(plan|itinerary|trip|tour|circuit|trail|journey|route)\b',
    'nearby': r'\b(near|nearby|nearest|around|close to|closest)\b',
    'hours': r'\b(open|opens|opening|timings?|hours|closed|closes|closing|shut)\b',
    'fee': r'\b(fees?|tickets?|price|prices|cost|charges?|entry fee)\b',
    'best_time': r'\b(best time|when (should|to|can) (i |we )?(visit|go)|season|weather|climate|which month|good time)\b',
    'reach': r'\b(how (do|can|should) (i|we) (get|reach|go)|how to (get|reach|go)|get to|getting to|reach|nearest (airport|station|railway)|airport|railway station|by train|by air)\b',
    'built': r'\b(who (built|made|constructed|commissioned|founded|created)|built by|which (dynasty|king|emperor|ruler)|what dynasty|founded by)\b',
    'architecture': r'\b(architecture|architectural|style|design|carvings?|sculptures?|built with|made of)\b',
    'legend': r'\b(legends?|myths?|mythology|stor(y|ies)|folklore|tales?)\b',
    'facts': r'\b(facts?|interesting|special|unique|significance|significant|famous for|why (is|are) .* famous|highlights?)\b',
    'history': r'\b(history|historical|past|when was|how old|origins?)\b',
    'overview': r'\b(tell me about|about|what is|what\'s|what are|describe|explain|info|information)\b',
}
COREF = r'\b(it|its|there|this place|that place|this site|that site|this location|this monument|here|the place|the site)\b'


def _norm(text):
    text = (text or '').lower().replace("'", '').replace('\u2019', '')
    return re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9\s-]', ' ', text)).strip()


def _haversine(a, b):
    lat1, lng1 = map(math.radians, a)
    lat2, lng2 = map(math.radians, b)
    h = (math.sin((lat2 - lat1) / 2) ** 2
         + math.cos(lat1) * math.cos(lat2) * math.sin((lng2 - lng1) / 2) ** 2)
    return 6371 * 2 * math.atan2(math.sqrt(h), math.sqrt(1 - h))


def _road(km_straight):
    km = km_straight * ROAD_FACTOR
    return round(km), km / ROAD_SPEED_KMH


def _fmt_hours(hours):
    if hours < 1:
        return f"{max(15, int(round(hours * 4)) * 15)} min"
    whole = int(hours)
    minutes = int(round((hours - whole) * 4)) * 15
    if minutes == 60:
        whole, minutes = whole + 1, 0
    return f"{whole} h {minutes} min" if minutes else f"{whole} h"


def _sentences(text):
    return [s.strip() for s in re.split(r'(?<=[.!?])\s+', text or '') if s.strip()]


def _describe_months(months):
    if not months:
        return ''
    if len(months) >= 12:
        return 'all year'
    return f"{MONTH_ABBR[months[0] - 1]} to {MONTH_ABBR[months[-1] - 1]}"


def _join(items):
    items = list(items)
    if len(items) <= 1:
        return ''.join(items)
    return ', '.join(items[:-1]) + ' and ' + items[-1]


class ChatbotService:
    def __init__(self, kg_service, route_service):
        self.kg_service = kg_service
        self.route_service = route_service
        self.sessions = OrderedDict()
        self._build_index()

    # ------------------------------------------------------------------ setup

    def _build_index(self):
        self.locations = [loc for loc in self.kg_service.get_all_locations() if self._coords(loc)]
        self.by_id = {loc.id: loc for loc in self.locations}

        aliases = {}
        for loc in self.locations:
            for alias in self._aliases_for(loc):
                aliases.setdefault(alias, loc.id)
        for alias, loc_id in SITE_ALIASES.items():
            if loc_id in self.by_id:
                aliases[_norm(alias)] = loc_id
        # Longest first, so "golden temple" wins over "golden".
        self.aliases = dict(sorted(aliases.items(), key=lambda kv: -len(kv[0])))
        self.fuzzy_keys = [a for a in self.aliases if len(a) >= 5]

        self.vectorizer = TfidfVectorizer(stop_words='english', ngram_range=(1, 2), sublinear_tf=True)
        docs = [self._site_text(loc) for loc in self.locations]
        faq_docs = [q for q, _ in GENERAL_FAQS]
        try:
            matrix = self.vectorizer.fit_transform(docs + faq_docs)
            self.site_vectors = matrix[:len(docs)]
            self.faq_vectors = matrix[len(docs):]
        except ValueError:
            self.site_vectors = self.faq_vectors = None
        print(f"Chatbot ready: {len(self.locations)} sites, {len(self.aliases)} names")

    def _aliases_for(self, loc):
        names = set()
        name = _norm(loc.name)
        names.add(name)
        names.add(_norm(loc.id.replace('-', ' ')))
        bracket = re.search(r'\(([^)]+)\)', loc.name)
        if bracket:
            names.add(_norm(bracket.group(1)))
        base = _norm(re.sub(r'\([^)]*\)', '', loc.name).split(',')[0])
        names.add(base)
        for part in base.split(' and '):
            names.add(part.strip())
        for suffix in SUFFIXES:
            if base.endswith(' ' + suffix):
                names.add(base[: -len(suffix) - 1].strip())
        return {n for n in names if n and n not in GENERIC_WORDS and len(n) >= 3}

    @staticmethod
    def _coords(loc):
        c = getattr(loc, 'coordinates', None)
        if c is None:
            return None
        if hasattr(c, 'lat'):
            lat, lng = c.lat, c.lng
        elif isinstance(c, dict):
            lat, lng = c.get('lat'), c.get('lng')
        elif isinstance(c, (list, tuple)) and len(c) >= 2:
            lat, lng = c[0], c[1]
        else:
            return None
        try:
            lat, lng = float(lat), float(lng)
        except (TypeError, ValueError):
            return None
        return (lat, lng) if (lat or lng) else None

    @staticmethod
    def _site_text(loc):
        legends = ' '.join(f"{getattr(l, 'title', '')} {getattr(l, 'description', '')}"
                           for l in getattr(loc, 'legends', []) or [])
        return ' '.join([
            loc.name, loc.name, loc.description or '', loc.history or '', loc.dynasty or '',
            loc.period or '', loc.category or '', ' '.join(loc.tags or []),
            ' '.join(getattr(loc, 'cultural_facts', []) or []), legends,
        ])

    def _theme_text(self, loc):
        # Only the main dynasty counts: "Various Hindu kingdoms, Mughal Empire, British Raj"
        # does not make Varanasi a Mughal site, and a nature reserve is never a dynasty's site.
        dynasty = '' if loc.category == 'natural' else re.split(r',| and ', loc.dynasty or '')[0]
        return ' '.join([loc.name, loc.description or '', dynasty, loc.category or '',
                         ' '.join(loc.tags or [])]).lower()

    # --------------------------------------------------------------- sessions

    def _session(self, session_id):
        if session_id in self.sessions:
            self.sessions.move_to_end(session_id)
        else:
            self.sessions[session_id] = {'history': [], 'focus': None, 'viewing': None}
            while len(self.sessions) > MAX_SESSIONS:
                self.sessions.popitem(last=False)
        return self.sessions[session_id]

    # ------------------------------------------------------------- public API

    def process_query(self, query, location_id=None, session_id=None):
        """Answer a question. Returns {'answer', 'confidence', 'followUpQuestions'}."""
        if isinstance(location_id, dict):  # older clients sent the whole location
            location_id = location_id.get('id')
        session = self._session(session_id or 'anonymous')

        # Opening a different site on the map makes it the subject of follow-ups.
        if location_id and location_id != session['viewing'] and location_id in self.by_id:
            session['viewing'] = location_id
            session['focus'] = location_id

        query = (query or '').strip()[:500]
        result = self._answer(query, session)

        if result.get('sites'):
            session['focus'] = result['sites'][-1]
        session['history'].append({'q': query, 'intent': result.get('intent')})
        del session['history'][:-MAX_HISTORY]

        return {
            'answer': result['answer'],
            'confidence': round(float(result.get('confidence', 0.5)), 2),
            'followUpQuestions': result.get('suggestions') or self._suggestions(result, session),
        }

    # ------------------------------------------------------------ understanding

    def _find_places(self, text):
        """Return (site ids, city names) mentioned in the text, in order of appearance."""
        norm = f" {_norm(text)} "
        taken = []
        hits = []

        def free(start, end):
            return all(end <= s or start >= e for s, e in taken)

        for alias, loc_id in self.aliases.items():
            for m in re.finditer(rf'(?<=\s){re.escape(alias)}(?=\s)', norm):
                if free(m.start(), m.end()):
                    taken.append((m.start(), m.end()))
                    hits.append((m.start(), 'site', loc_id))
        for city in sorted(CITIES, key=len, reverse=True):
            for m in re.finditer(rf'(?<=\s){re.escape(city)}(?=\s)', norm):
                if free(m.start(), m.end()):
                    taken.append((m.start(), m.end()))
                    hits.append((m.start(), 'city', city))

        if not any(kind == 'site' for _, kind, _ in hits):
            hits.extend(self._fuzzy_sites(norm, taken))

        hits.sort()
        sites, cities = [], []
        for _, kind, value in hits:
            target = sites if kind == 'site' else cities
            if value not in target:
                target.append(value)
        return sites, cities

    def _fuzzy_sites(self, norm, taken):
        """Catch misspellings like 'hampy' or 'khajurao'."""
        words = norm.split()
        found = []
        skip = set(GENERIC_WORDS) | set(WEEKDAYS) | set(MONTHS) | set(CITIES) | {'elephant', 'elephants'}
        for size in (3, 2, 1):
            for i in range(len(words) - size + 1):
                gram = ' '.join(words[i:i + size])
                if len(gram) < 5 or gram in skip:
                    continue
                match = difflib.get_close_matches(gram, self.fuzzy_keys, n=1, cutoff=0.8)
                if match:
                    pos = norm.find(f' {gram} ')
                    if all(pos + 1 >= e or pos + 1 + len(gram) <= s for s, e in taken):
                        taken.append((pos + 1, pos + 1 + len(gram)))
                        found.append((pos + 1, 'site', self.aliases[match[0]]))
        return found

    @staticmethod
    def _intents(text):
        lower = text.lower()
        return {name for name, pattern in INTENT_PATTERNS.items() if re.search(pattern, lower)}

    @staticmethod
    def _themes(text):
        lower = f" {text.lower()} "
        return [theme for theme, stems in THEME_TRIGGERS.items()
                if any(re.search(rf'\b{re.escape(stem)}', lower) for stem in stems)]

    @staticmethod
    def _area(text):
        lower = text.lower()
        for region in REGIONS:
            short = region.replace(' india', '')
            if region in lower or re.search(rf'\b{short}(ern)? india\b', lower) or \
                    (short == 'south' and re.search(r'\bsouth(ern)?\b', lower) and 'south africa' not in lower):
                return ('region', region)
        for state in STATES:
            if re.search(rf'\b{state}\b', lower):
                return ('state', STATE_ALIASES.get(state, state))
        return None

    def _in_area(self, loc, area):
        kind, value = area
        if kind == 'region':
            lat, lng = self._coords(loc)
            lo_lat, hi_lat, lo_lng, hi_lng = REGIONS[value]
            return lo_lat <= lat <= hi_lat and lo_lng <= lng <= hi_lng
        if loc.id in SITE_STATES:
            return SITE_STATES[loc.id] == value
        text = ' '.join([loc.description or '', loc.history or '', ' '.join(loc.tags or [])]).lower()
        return value in text

    def _matches_theme(self, loc, theme):
        text = self._theme_text(loc)
        return any(word in text for word in THEMES[theme])

    @staticmethod
    def _article(phrase):
        return 'an' if re.match(r'(8|11|18|[aeiou])', phrase.lower()) else 'a'

    @staticmethod
    def _days_in(text):
        lower = text.lower()
        m = re.search(r'(\d{1,2})\s*-?\s*(day|days|night|nights)\b', lower)
        if m:
            return max(1, min(30, int(m.group(1))))
        m = re.search(r'(\d)\s*-?\s*weeks?\b', lower)
        if m:
            return min(30, 7 * int(m.group(1)))
        words = {'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5, 'six': 6, 'seven': 7,
                 'eight': 8, 'nine': 9, 'ten': 10, 'twelve': 12, 'fourteen': 14}
        m = re.search(r'\b(' + '|'.join(words) + r')\s*-?\s*(day|days|night|nights)\b', lower)
        if m:
            return words[m.group(1)]
        if re.search(r'\b(two weeks|fortnight)\b', lower):
            return 14
        if re.search(r'\b(a|one) week\b', lower):
            return 7
        if 'weekend' in lower:
            return 2
        return None

    # ---------------------------------------------------------------- routing

    def _answer(self, query, session):
        if not query:
            return {'answer': "Ask me about any of the heritage sites on the map, or ask for a trip plan.",
                    'confidence': 0.3, 'intent': 'empty'}

        intents = self._intents(query)
        sites, cities = self._find_places(query)
        themes = self._themes(query)
        area = self._area(query)
        refers_back = bool(re.search(COREF, query.lower()))
        focus = session.get('focus')

        site_intents = intents & {'hours', 'fee', 'best_time', 'reach', 'built', 'architecture',
                                  'legend', 'facts', 'history'}

        # Small talk only when the message is about nothing else.
        if not sites and not cities and not themes and not site_intents and 'plan' not in intents:
            if 'greeting' in intents:
                return self._greeting()
            if 'thanks' in intents:
                return {'answer': "You're welcome! Ask me any time about a site, its legends or a route. Namaste!",
                        'confidence': 0.9, 'intent': 'thanks'}
            if 'help' in intents:
                return self._help()

        # Compare two places.
        if 'compare' in intents or (len(sites) >= 2 and re.search(r'\b(or|which)\b', query.lower())
                                    and not intents & {'plan', 'nearby'}):
            pair = sites[:2]
            if len(pair) == 1 and focus and focus != pair[0]:
                pair = [focus, pair[0]]
            if len(pair) == 2:
                return self._compare(*pair)

        # Trip planning.
        if 'plan' in intents and not ('reach' in intents and sites):
            days = self._days_in(query)
            start = self._plan_start(query, sites, cities)
            if days is None and not start and not themes and not area and (sites or (refers_back and focus)):
                return self._visit_plan(sites[0] if sites else focus)
            if not start and refers_back and focus and not sites and not cities:
                start = ('site', focus)
            return self._plan_trip(days or 5, start, themes, area, explicit_days=days is not None)
        if self._days_in(query) and (themes or area or cities or 'visit' in query.lower()):
            return self._plan_trip(self._days_in(query), self._plan_start(query, sites, cities), themes, area,
                                   explicit_days=True)

        # What's nearby.
        if 'nearby' in intents and not site_intents - {'reach'}:
            if sites:
                return self._nearby_site(sites[0])
            if cities:
                return self._nearby_point(CITIES[cities[0]], self._city_name(cities[0]))
            if focus:
                return self._nearby_site(focus)

        # Questions about one site.
        subject = sites[0] if sites else None
        if not subject and not cities and (site_intents or refers_back) and focus and not (themes or area):
            subject = focus
        if subject:
            return self._site_answer(subject, site_intents, intents, query)

        # A city: answer for the sites in it.
        if cities:
            return self._city_answer(cities[0], site_intents, query)

        # Lists by theme or area ("Mughal monuments", "temples in Tamil Nadu").
        if themes or area:
            return self._list_sites(themes, area)

        if site_intents and not focus:
            return {'answer': "Which site do you mean? Name one (for example *Hampi* or *the Taj Mahal*) "
                              "or open a site on the map and ask again.",
                    'confidence': 0.4, 'intent': 'clarify'}

        return self._retrieve(query)

    # --------------------------------------------------------- site answers

    def _site_answer(self, loc_id, site_intents, intents, query):
        loc = self.by_id[loc_id]
        order = ['hours', 'fee', 'best_time', 'reach', 'built', 'legend', 'architecture', 'facts', 'history']
        chosen = [i for i in order if i in site_intents]
        if not chosen:
            return self._overview(loc)

        handlers = {
            'hours': lambda: self._hours(loc, query),
            'fee': lambda: self._fee(loc),
            'best_time': lambda: self._best_time(loc, query),
            'reach': lambda: self._reach(loc),
            'built': lambda: self._built(loc),
            'legend': lambda: self._legends(loc),
            'architecture': lambda: self._architecture(loc),
            'facts': lambda: self._facts(loc),
            'history': lambda: self._history(loc),
        }
        # Answer up to two things asked together ("history and legends of Hampi").
        parts = [handlers[i]() for i in chosen[:2]]
        answer = '\n\n'.join(p['answer'] for p in parts)
        return {'answer': answer, 'confidence': min(p['confidence'] for p in parts),
                'intent': chosen[0], 'sites': [loc_id]}

    def _overview(self, loc):
        lines = [f"**{loc.name}**: {loc.description.rstrip('.')}."]
        meta = [x for x in (loc.period, loc.dynasty) if x and x != 'Unknown']
        if meta:
            lines.append(f"*{' · '.join(meta)}*")
        intro = ' '.join(_sentences(loc.history)[:2])
        if intro:
            lines.append(intro)
        facts = getattr(loc, 'cultural_facts', []) or []
        if facts:
            lines.append(f"• {facts[0]}")
        practical = []
        if getattr(loc, 'best_time_to_visit', ''):
            practical.append(f"best season {loc.best_time_to_visit}")
        if getattr(loc, 'closed_on', []):
            practical.append(f"closed on {_join(d + 's' for d in loc.closed_on)}")
        if practical:
            lines.append(f"Good to know: {'; '.join(practical)}.")
        return {'answer': '\n'.join(lines), 'confidence': 0.9, 'intent': 'overview', 'sites': [loc.id]}

    def _hours(self, loc, query):
        hours = getattr(loc, 'opening_hours', '') or ''
        closed = getattr(loc, 'closed_on', []) or []
        note = getattr(loc, 'visit_note', '') or ''
        day = next((d for d in WEEKDAYS if d in query.lower()), None)
        lines = []
        if day:
            if day.title() in closed:
                lines.append(f"No, **{loc.name}** is closed on {day.title()}s.")
            elif hours:
                lines.append(f"Yes, **{loc.name}** is open on {day.title()}s.")
            else:
                lines.append(f"I have no record of {loc.name} closing on {day.title()}s.")
        if hours:
            lines.append(f"**Opening hours**: {hours}.")
        if closed:
            lines.append(f"**Closed**: every {_join(closed)}.")
        elif hours and not day:
            lines.append("It is open every day of the week.")
        if note:
            lines.append(note)
        if not hours and not closed:
            return {'answer': f"I don't have opening hours for {loc.name}. Check with the site or the local tourist office before you go.",
                    'confidence': 0.5}
        lines.append("_Timings change, so confirm before you go._")
        return {'answer': '\n'.join(lines), 'confidence': 0.9}

    def _fee(self, loc):
        lines = [f"I don't hold verified ticket prices for **{loc.name}**: they change often and differ for "
                 "Indian citizens, SAARC/BIMSTEC visitors and other foreign nationals. Check the official "
                 "booking site of the Archaeological Survey of India (for ASI monuments) or the ticket counter."]
        if getattr(loc, 'opening_hours', ''):
            lines.append(f"**Opening hours**: {loc.opening_hours}.")
        if getattr(loc, 'closed_on', []):
            lines.append(f"**Closed**: every {_join(loc.closed_on)}.")
        return {'answer': '\n'.join(lines), 'confidence': 0.6}

    def _best_time(self, loc, query):
        months = getattr(loc, 'best_months', []) or []
        season = getattr(loc, 'best_time_to_visit', '') or _describe_months(months)
        asked = next((i + 1 for i, m in enumerate(MONTHS)
                      if re.search(rf'\b({m}|{m[:3]})\b', query.lower())), None)
        lines = []
        if asked and months:
            month = MONTHS[asked - 1].title()
            if asked in months:
                lines.append(f"Yes, {month} is a good time for **{loc.name}**.")
            else:
                lines.append(f"{month} is outside the best season for **{loc.name}**.")
        if season:
            lines.append(f"**Best time to visit {loc.name}**: {season}.")
        else:
            lines.append(f"For {loc.name}, as for most sites in India, October to March is usually the most comfortable.")
        if getattr(loc, 'visit_note', ''):
            lines.append(loc.visit_note)
        if getattr(loc, 'closed_on', []):
            lines.append(f"Remember it is closed on {_join(d + 's' for d in loc.closed_on)}.")
        return {'answer': '\n'.join(lines), 'confidence': 0.9 if season else 0.6}

    def _reach(self, loc):
        coords = self._coords(loc)
        city, km = self._nearest_city(coords)
        lines = [f"**Getting to {loc.name}**"]
        if loc.id in TRAVEL_NOTES:
            lines.append(TRAVEL_NOTES[loc.id])
        elif city and km > 3:
            road_km, hours = _road(km)
            lines.append(f"The nearest major city is **{self._city_name(city)}**, about {road_km} km by road "
                         f"(roughly {_fmt_hours(hours)} by car).")
            lines.append("Check train and flight options into that city, then take a taxi or bus for the last stretch.")
        elif city:
            lines.append(f"It is in **{self._city_name(city)}** itself, so local taxis, auto-rickshaws and app cabs work well.")
        return {'answer': '\n'.join(lines), 'confidence': 0.85 if loc.id in TRAVEL_NOTES else 0.7}

    def _built(self, loc):
        keywords = r'\b(built|commission|construct|founded|established|erected|carved|excavated|patron|by (king|emperor|the))'
        picked = [s for s in _sentences(loc.history) if re.search(keywords, s.lower())][:3]
        if not picked:
            picked = _sentences(loc.history)[:2]
        lines = []
        if loc.dynasty and loc.dynasty != 'Unknown':
            lines.append(f"**{loc.name}** is associated with the **{loc.dynasty}**"
                         + (f" ({loc.period})." if loc.period else "."))
        lines.append(' '.join(picked))
        return {'answer': '\n'.join(l for l in lines if l), 'confidence': 0.9}

    def _architecture(self, loc):
        words = r'(architect|style|carv|dome|marble|sandstone|granite|pillar|gopuram|sculpt|rock-cut|design|inlay|minaret|arch|tower|shikhara|relief|fresco|painting|brick)'
        pool = _sentences(loc.description) + _sentences(loc.history) + list(getattr(loc, 'cultural_facts', []) or [])
        picked = []
        for s in pool:
            if re.search(words, s.lower()) and s not in picked:
                picked.append(s)
        styles = [t for t in (loc.tags or []) if re.search(r'architect|style|rock-cut|dravidian|indo', t.lower())]
        lines = [f"**Architecture of {loc.name}**"]
        if styles:
            lines.append(f"Style: {_join(styles)}.")
        lines.extend(f"• {s}" for s in picked[:4])
        if len(lines) == 1:
            lines.append(loc.description)
        return {'answer': '\n'.join(lines), 'confidence': 0.85 if picked else 0.6}

    def _legends(self, loc):
        legends = getattr(loc, 'legends', []) or []
        if not legends:
            return {'answer': f"I don't have any legends recorded for {loc.name}. Here's a fact instead: "
                              + ((getattr(loc, 'cultural_facts', []) or [loc.description])[0]),
                    'confidence': 0.5}
        lines = [f"**Legends of {loc.name}**"]
        for legend in legends[:3]:
            lines.append(f"• **{legend.title}**: {legend.description}")
        return {'answer': '\n'.join(lines), 'confidence': 0.9}

    def _facts(self, loc):
        facts = getattr(loc, 'cultural_facts', []) or []
        lines = [f"**What makes {loc.name} special**", loc.description.rstrip('.') + '.']
        lines.extend(f"• {f}" for f in facts[:4])
        return {'answer': '\n'.join(lines), 'confidence': 0.9 if facts else 0.6}

    def _history(self, loc):
        lines = [f"**History of {loc.name}**"]
        meta = [x for x in (loc.period, loc.dynasty) if x and x != 'Unknown']
        if meta:
            lines.append(f"*{' · '.join(meta)}*")
        lines.append(loc.history or loc.description)
        return {'answer': '\n'.join(lines), 'confidence': 0.9}

    # ------------------------------------------------------ multi-site answers

    def _sites_near(self, point, radius_km, exclude=None):
        found = []
        for loc in self.locations:
            if loc.id == exclude:
                continue
            km = _haversine(point, self._coords(loc))
            if km <= radius_km:
                found.append((km, loc))
        found.sort(key=lambda x: x[0])
        return found

    def _city_answer(self, city, site_intents, query):
        name = self._city_name(city)
        here = [loc for _, loc in self._sites_near(CITIES[city], CITY_RADIUS_KM)]
        if not here:
            near = self._nearby_point(CITIES[city], name)
            near['answer'] = f"None of my heritage sites are inside {name} itself.\n\n" + near['answer']
            return near
        if len(here) == 1:
            return self._site_answer(here[0].id, site_intents, self._intents(query), query)
        lines = []
        if 'hours' in site_intents:
            lines.append(f"**Opening hours in {name}**")
            for loc in here:
                closed = f" Closed on {_join(d + 's' for d in loc.closed_on)}." if loc.closed_on else ''
                lines.append(f"• **{loc.name}**: {loc.opening_hours or 'no hours on record'}.{closed}")
        elif 'best_time' in site_intents:
            seasons = {loc.best_time_to_visit for loc in here if loc.best_time_to_visit}
            if len(seasons) == 1:
                lines.append(f"**Best time to visit {name}**: {seasons.pop()}, which suits all of its sites "
                             f"({_join(loc.name for loc in here)}).")
            else:
                lines.append(f"**Best time to visit {name}'s sites**")
                lines.extend(f"• **{loc.name}**: {loc.best_time_to_visit}" for loc in here)
        elif 'reach' in site_intents:
            return self._reach(here[0]) | {'sites': [here[0].id]}
        else:
            lines.append(f"**Heritage sites in {name}**")
            lines.extend(f"• **{loc.name}**: {loc.description}" for loc in here)
        return {'answer': '\n'.join(lines), 'confidence': 0.85, 'intent': 'city',
                'suggestions': [f"Tell me about {loc.name}" for loc in here[:3]] + [f"Plan a 3-day trip from {name}"]}

    def _nearby_site(self, loc_id):
        loc = self.by_id[loc_id]
        result = self._nearby_point(self._coords(loc), loc.name, exclude=loc_id)
        result['sites'] = [loc_id]
        return result

    def _nearby_point(self, point, label, exclude=None):
        near = self._sites_near(point, 300, exclude=exclude)
        note = ''
        if not near:
            near = sorted(((_haversine(point, self._coords(l)), l) for l in self.locations if l.id != exclude),
                          key=lambda x: x[0])[:3]
            note = "Nothing in my list is within 300 km; these are the closest:"
        lines = [f"**Heritage sites near {label}**"]
        if note:
            lines.append(note)
        for km, loc in near[:6]:
            road_km, hours = _road(km)
            where = 'in the same area' if km < 3 else f"{road_km} km, about {_fmt_hours(hours)} by road"
            lines.append(f"• **{loc.name}** ({where}): {loc.description}")
        return {'answer': '\n'.join(lines), 'confidence': 0.85, 'intent': 'nearby',
                'suggestions': [f"Tell me about {loc.name}" for _, loc in near[:3]]
                + [f"Plan a 3-day trip from {label}"]}

    def _compare(self, id_a, id_b):
        a, b = self.by_id[id_a], self.by_id[id_b]
        rows = [('Era', a.period, b.period), ('Built under', a.dynasty, b.dynasty),
                ('Type', a.category.title(), b.category.title()),
                ('Best season', a.best_time_to_visit, b.best_time_to_visit),
                ('Closed', _join(a.closed_on) or 'open daily', _join(b.closed_on) or 'open daily')]
        lines = [f"**{a.name} vs {b.name}**"]
        for label, va, vb in rows:
            if va or vb:
                lines.append(f"• **{label}**: {va or '?'} | {vb or '?'}")
        lines.append(f"\n**{a.name}**: {a.description}")
        lines.append(f"**{b.name}**: {b.description}")
        km = _haversine(self._coords(a), self._coords(b))
        road_km, hours = _road(km)
        lines.append(f"\nThey are about {road_km} km apart by road (around {_fmt_hours(hours)} driving)"
                     + (", so pair them with a train or flight." if hours > 9 else "."))
        return {'answer': '\n'.join(lines), 'confidence': 0.9, 'intent': 'compare', 'sites': [id_a, id_b]}

    def _list_sites(self, themes, area):
        matches = [loc for loc in self.locations
                   if all(self._matches_theme(loc, t) for t in themes)
                   and (area is None or self._in_area(loc, area))]
        label = ' '.join(themes) + (' sites' if themes else 'Heritage sites')
        where = f" in {area[1].title()}" if area else ''
        if not matches and themes and area:  # loosen: any of the themes
            matches = [loc for loc in self.locations
                       if any(self._matches_theme(loc, t) for t in themes) and self._in_area(loc, area)]
        if not matches:
            return {'answer': f"I couldn't find {label.lower()}{where} in the knowledge graph. "
                              "Try a broader theme, such as temples, forts or UNESCO sites.",
                    'confidence': 0.4, 'intent': 'list'}
        lines = [f"**{label[0].upper() + label[1:]}{where}** ({len(matches)} in the knowledge graph)"]
        for loc in matches[:8]:
            lines.append(f"• **{loc.name}**: {loc.description}")
        if len(matches) > 8:
            lines.append(f"…and {_join(l.name for l in matches[8:])}.")
        days = min(10, max(3, len(matches[:6]) + 2))
        trip = f"Plan {self._article(str(days))} {days}-day {themes[0] if themes else ''} trip{where.lower()}".replace('  ', ' ')
        return {'answer': '\n'.join(lines), 'confidence': 0.85, 'intent': 'list',
                'suggestions': [f"Tell me about {loc.name}" for loc in matches[:3]] + [trip]}

    # ------------------------------------------------------------ trip plans

    def _plan_start(self, query, sites, cities):
        m = re.search(r'\b(?:from|starting (?:at|in|from)|start (?:at|in|from)|based in)\s+(.+?)(?=\s+(?:for|in|with|to|over|and|covering|visiting|including)\b|[,.?!]|$)',
                      query.lower())
        if m:
            s_sites, s_cities = self._find_places(m.group(1))
            if s_sites:
                return ('site', s_sites[0])
            if s_cities:
                return ('city', s_cities[0])
        return None

    def _stay_days(self, loc):
        return 2 if loc.id in SPRAWLING_SITES else 1

    def _group_label(self, group):
        if len(group['sites']) == 1:
            return group['sites'][0].name
        city, km = self._nearest_city(group['coords'])
        return self._city_name(city) if city and km <= 25 else None

    def _plan_trip(self, days, start, themes, area, explicit_days=True):
        def score(loc):
            if area and not self._in_area(loc, area):
                return 0
            s = 1.0
            if themes:
                hits = sum(self._matches_theme(loc, t) for t in themes)
                if not hits:
                    return 0
                s += hits
            if any('unesco' in t.lower() for t in loc.tags or []):
                s += 0.3
            return s

        start_site = self.by_id[start[1]] if start and start[0] == 'site' else None

        # Sites in the same city become one stop, so Delhi's five monuments are one visit
        # rather than five separate days.
        groups = []
        for s, loc in sorted(((score(l), l) for l in self.locations), key=lambda x: -x[0]):
            if s <= 0 and loc is not start_site:
                continue
            c = self._coords(loc)
            home = next((g for g in groups if _haversine(c, g['coords']) <= GROUP_RADIUS_KM), None)
            if home:
                home['sites'].append(loc)
                home['score'] += 0.25 * max(s, 0.5)
            else:
                groups.append({'sites': [loc], 'coords': c, 'score': max(s, 0.5)})
        for g in groups:
            n = len(g['sites'])
            g['stay'] = max(self._stay_days(g['sites'][0]), math.ceil(n / 2)) if n > 1 else self._stay_days(g['sites'][0])
        if not groups:
            return {'answer': "I couldn't find sites matching that trip. Try a broader theme or region.",
                    'confidence': 0.4, 'intent': 'plan'}

        start_label = None
        if start_site:
            point = self._coords(start_site)
            start_label = start_site.name
        elif start:
            point = CITIES[start[1]]
            start_label = self._city_name(start[1])
        else:
            # No start given: begin where the best-matching sites cluster.
            def density(g):
                return sum(o['score'] / (1 + _haversine(g['coords'], o['coords']) / 150) for o in groups)
            point = max(groups, key=density)['coords']
        # Begin with whatever is at the starting point.
        opening = min(groups, key=lambda g: _haversine(point, g['coords']))
        if _haversine(point, opening['coords']) > GROUP_RADIUS_KM:
            opening = None

        stops, used = [], 0
        current = point
        remaining = list(groups)
        while remaining:
            best = None
            for g in ([opening] if opening and not stops and opening in remaining else remaining):
                km = _haversine(current, g['coords'])
                _, hours = _road(km)
                travel = 1 if hours > OWN_TRAVEL_DAY_HOURS else 0
                stay = g['stay']
                while stay > 1 and used + stay + travel > days:  # shorten a stay rather than skip a stop
                    stay -= 1
                if used + stay + travel > days:
                    continue
                # Worth per day spent, travel days included, with a mild penalty for long drives.
                value = g['score'] * (stay / g['stay']) / (stay + travel) / (1 + hours / 4)
                if best is None or value > best[0]:
                    best = (value, g, hours, stay, travel, km)
            if best is None:
                break
            _, g, hours, stay, travel, km = best
            stops.append({'group': g, 'stay': stay, 'travel': travel, 'hours': hours, 'km': km})
            used += stay + travel
            current = g['coords']
            remaining = [r for r in remaining if r is not g]

        if not stops:
            return {'answer': f"{days} day(s) isn't enough to reach any matching site from {start_label}. Try a few more days.",
                    'confidence': 0.4, 'intent': 'plan'}

        theme_label = ' '.join(themes) + ' ' if themes else ''
        title = f"**{self._article(str(days)).title()} {days}-day {theme_label}heritage trip**"
        if start_label:
            title += f" from {start_label}"
        if area:
            title += f" in {area[1].title()}"
        lines = [title]
        day, total_km = 1, 0
        for stop in stops:
            g, stay = stop['group'], stop['stay']
            road_km, _ = _road(stop['km'])
            total_km += road_km
            label = self._group_label(g)
            names = _join(l.name for l in g['sites'][: max(2, stay * 2 + 1)])
            if stop['travel']:
                lines.append(f"• **Day {day}**: travel to {label or names} ({road_km} km, about {_fmt_hours(stop['hours'])} by road)")
                day += 1
            span = f"Day {day}" if stay == 1 else f"Days {day}–{day + stay - 1}"
            hop = ''
            if not stop['travel'] and road_km > 5:
                hop = (f" ({road_km} km, {_fmt_hours(stop['hours'])} drive in the morning)" if stop['hours'] >= 1.5
                       else f" ({road_km} km in the morning)")
            sites = g['sites'][: max(2, stay * 2 + 1)]
            if len(sites) == 1:
                loc = sites[0]
                closed = f" Closed {_join(d + 's' for d in loc.closed_on)}." if loc.closed_on else ''
                lines.append(f"• **{span}**: {loc.name}{hop}. {loc.description.rstrip('.')}.{closed}")
            else:
                closed = [f"{l.name} {_join(d + 's' for d in l.closed_on)}" for l in sites if l.closed_on]
                note = f" Closed: {'; '.join(closed)}." if closed else ''
                where = f"{label}{hop}: {names}" if label else f"{names}{hop}"
                lines.append(f"• **{span}**: {where}.{note}")
            day += stay
        spare = days - (day - 1)
        summary = f"\n{len(stops)} stop{'s' if len(stops) > 1 else ''}, about {total_km} km by road."
        if spare > 0:
            summary += f" That leaves {spare} spare day{'s' if spare > 1 else ''} for rest or a slower pace."
        if not explicit_days:
            summary += " I assumed 5 days; say \"plan a 7-day trip\" to change that."
        lines.append(summary)
        lines.append("For dated days, closed-day checks and editable stays, use **Plan a journey** on the map.")

        named = [l.name for s in stops for l in s['group']['sites'][:1]]
        longer = min(30, days + 3)
        more = f"Plan {self._article(str(longer))} {longer}-day {theme_label}trip".replace('  ', ' ').rstrip()
        return {'answer': '\n'.join(lines), 'confidence': 0.85, 'intent': 'plan',
                'sites': [stops[-1]['group']['sites'][0].id],
                'suggestions': [f"Tell me about {n}" for n in named[:2]]
                + [more + (f" from {start_label}" if start_label else ''), f"Best time to visit {named[0]}"]}

    def _visit_plan(self, loc_id):
        loc = self.by_id[loc_id]
        lines = [f"**Planning a visit to {loc.name}**"]
        if loc.best_time_to_visit:
            lines.append(f"• **Season**: {loc.best_time_to_visit}")
        if loc.opening_hours:
            lines.append(f"• **Hours**: {loc.opening_hours}")
        if loc.closed_on:
            lines.append(f"• **Closed**: {_join(d + 's' for d in loc.closed_on)}")
        lines.append(f"• **Time needed**: {'two days' if loc.id in SPRAWLING_SITES else 'a day'}")
        if loc.visit_note:
            lines.append(f"• **Tip**: {loc.visit_note}")
        city, km = self._nearest_city(self._coords(loc))
        if city and km > 3:
            lines.append(f"• **Getting there**: nearest major city is {self._city_name(city)} (about {_road(km)[0]} km by road)")
        near = self._sites_near(self._coords(loc), 200, exclude=loc_id)
        if near:
            lines.append(f"• **Combine with**: {_join(l.name for _, l in near[:3])}")
        return {'answer': '\n'.join(lines), 'confidence': 0.85, 'intent': 'visit', 'sites': [loc_id]}

    # --------------------------------------------------------------- fallbacks

    def _retrieve(self, query):
        if self.site_vectors is None:
            return self._fallback()
        try:
            q = self.vectorizer.transform([query])
        except ValueError:
            return self._fallback()
        faq_scores = cosine_similarity(q, self.faq_vectors).flatten()
        site_scores = cosine_similarity(q, self.site_vectors).flatten()
        best_faq = int(faq_scores.argmax())
        best_site = int(site_scores.argmax())
        if faq_scores[best_faq] >= 0.35 and faq_scores[best_faq] >= site_scores[best_site]:
            return {'answer': GENERAL_FAQS[best_faq][1], 'confidence': float(min(0.85, 0.5 + faq_scores[best_faq])),
                    'intent': 'faq'}
        if site_scores[best_site] >= 0.12:
            loc = self.locations[best_site]
            ranked = site_scores.argsort()[::-1]
            others = [self.locations[i].name for i in ranked[1:3] if site_scores[i] >= 0.08]
            result = self._overview(loc)
            result['answer'] = "Here's the closest match in the knowledge graph:\n\n" + result['answer']
            result['confidence'] = float(min(0.75, 0.4 + site_scores[best_site]))
            result['intent'] = 'search'
            if others:
                result['suggestions'] = [f"Tell me about {n}" for n in others] + [f"Legends of {loc.name}"]
            return result
        return self._fallback()

    def _fallback(self):
        return {'answer': "I couldn't match that to a site or topic I know. I cover "
                          f"{len(self.locations)} heritage sites across India. You can ask things like:\n"
                          "• *When is the Taj Mahal open?*\n• *Legends of Hampi*\n"
                          "• *Mughal monuments*\n• *Plan a 5-day trip from Delhi*",
                'confidence': 0.3, 'intent': 'fallback'}

    def _greeting(self):
        return {'answer': "Namaste! I'm your heritage guide. Ask me about any site on the map: its history, "
                          "legends, opening hours, best season or how to get there. I can also list sites by "
                          "theme or sketch a trip plan.",
                'confidence': 0.9, 'intent': 'greeting'}

    def _help(self):
        return {'answer': "Here's what I can do:\n"
                          "• **About a site**: history, who built it, architecture, legends, key facts\n"
                          "• **Visiting**: opening hours, closed days, best season, how to get there\n"
                          "• **Exploring**: sites near a place, sites by theme (*Chola temples*, *forts in Rajasthan*), comparing two sites\n"
                          "• **Trips**: *Plan a 6-day temple trip from Chennai*\n"
                          "Open a site on the map and I'll answer follow-ups like *when is it open?* about it.",
                'confidence': 0.9, 'intent': 'help'}

    # ----------------------------------------------------------------- helpers

    def _nearest_city(self, coords):
        best, best_km = None, float('inf')
        for city, point in CITIES.items():
            km = _haversine(coords, point)
            if km < best_km:
                best, best_km = city, km
        return best, best_km

    @staticmethod
    def _city_name(city):
        return CITY_DISPLAY.get(city, city.title())

    def _suggestions(self, result, session):
        loc_id = (result.get('sites') or [None])[-1]
        if not loc_id and result.get('intent') not in {'greeting', 'thanks', 'help', 'faq', 'fallback',
                                                         'empty', 'list', 'plan', 'city'}:
            loc_id = session.get('focus')
        loc = self.by_id.get(loc_id)
        if not loc:
            return ["Tell me about Hampi", "When is the Taj Mahal open?",
                    "Mughal monuments", "Plan a 5-day trip from Delhi"]
        asked = {h.get('intent') for h in session['history'][-6:]} | {result.get('intent')}
        n = loc.name
        options = [
            ('history', f"History of {n}"),
            ('legend', f"Legends of {n}"),
            ('best_time', f"Best time to visit {n}"),
            ('hours', f"When is {n} open?"),
            ('reach', f"How do I reach {n}?"),
            ('nearby', f"What's near {n}?"),
            ('architecture', f"Architecture of {n}"),
            ('built', f"Who built {n}?"),
        ]
        picks = [text for intent, text in options if intent not in asked]
        return picks[:4]

    # ------------------------------------------------------------ legacy API

    def get_recommendations(self, preferences):
        """Suggest sites for a set of interests (used by /api/chatbot/recommend)."""
        interests = [str(i) for i in (preferences or {}).get('interests', [])]
        themes = self._themes(' '.join(interests).replace('_', ' '))
        picks = [loc for loc in self.locations if not themes or any(self._matches_theme(loc, t) for t in themes)]
        return {
            'recommendations': [{'id': loc.id, 'name': loc.name, 'description': loc.description,
                                 'duration': '2 days' if loc.id in SPRAWLING_SITES else '1 day',
                                 'highlights': (getattr(loc, 'cultural_facts', []) or [])[:2]}
                                for loc in picks[:6]],
            'message': 'Sites that match your interests.' if picks else 'Tell me what kinds of sites interest you.',
        }
