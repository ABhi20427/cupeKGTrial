"""Chatbot behaviour on the bundled site data.

Run from cupe-kg-backend:  python -m unittest discover tests
"""

import contextlib
import io
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

with contextlib.redirect_stdout(io.StringIO()):
    from services.chatbot_service import ChatbotService
    from services.kg_service import KnowledgeGraphService

    KG = KnowledgeGraphService(use_placeholder=True)
    BOT = ChatbotService(KG, None)


def ask(question, location_id=None, session='test'):
    return BOT.process_query(question, location_id=location_id, session_id=session)


class SiteResolution(unittest.TestCase):
    def test_every_site_name_resolves_to_itself(self):
        for loc in BOT.locations:
            sites, _ = BOT._find_places(f"Who built {loc.name}?")
            self.assertEqual(sites[:1], [loc.id], loc.name)

    def test_aliases_and_typos(self):
        cases = {'hampy history': 'hampi', 'legends of khajurao': 'khajuraho',
                 'the sun temple': 'konark', 'tanjore big temple': 'thanjavur',
                 "humayun's tomb": 'humayuns-tomb', 'sanchi': 'sanchi-stupa'}
        for text, site in cases.items():
            self.assertEqual(BOT._find_places(text)[0][:1], [site], text)

    def test_common_words_are_not_sites(self):
        for word in ['elephant', 'temple', 'history', 'palace', 'india', 'visit', 'golden']:
            self.assertEqual(BOT._find_places(word)[0], [], word)


class Answers(unittest.TestCase):
    def test_closed_day_question_gets_a_direct_answer(self):
        self.assertIn('closed on Fridays', ask('Is the Taj Mahal open on Friday?')['answer'])
        self.assertIn('Yes', ask('Is the Taj Mahal open on Saturday?')['answer'])

    def test_question_types_route_to_the_named_site(self):
        self.assertIn('Getting to Konark', ask('How do I get to Konark?')['answer'])
        self.assertIn('Ajanta', ask("What's the entry fee for Ajanta?")['answer'])
        self.assertIn('Narasimhadeva', ask('Who built the Konark Sun Temple?')['answer'])
        self.assertIn('Hampi vs Khajuraho', ask('Compare Hampi and Khajuraho')['answer'])

    def test_no_invented_ticket_prices(self):
        answer = ask('How much is the ticket for Hampi?')['answer']
        self.assertNotRegex(answer, r'(₹|Rs\.?|INR)\s*\d')

    def test_follow_ups_use_the_last_site(self):
        ask('Tell me about Hampi', session='follow')
        self.assertIn('sunrise to sunset', ask('when is it open?', session='follow')['answer'])
        self.assertIn('Hosapete', ask('how do I get there', session='follow')['answer'])

    def test_follow_ups_use_the_site_open_on_the_map(self):
        self.assertIn('closed on Mondays', ask('Is it open on monday?', location_id='ajanta', session='map')['answer'])

    def test_old_clients_sending_a_location_object_still_work(self):
        self.assertIn('Ellora', ask('history', location_id={'id': 'ellora'}, session='obj')['answer'])

    def test_season_check_for_a_month(self):
        self.assertIn('Yes, July', ask('Is July a good time for Ajanta?')['answer'])
        self.assertIn('outside the best season', ask('Is May a good time for Hampi?')['answer'])

    def test_theme_lists_use_main_dynasty_only(self):
        answer = ask('what are mughal monuments')['answer']
        self.assertIn('Taj Mahal', answer)
        self.assertNotIn('Varanasi', answer)
        self.assertNotIn('Sundarbans', answer)

    def test_state_filter(self):
        answer = ask('temples in tamil nadu')['answer']
        for name in ['Madurai', 'Thanjavur', 'Kanchipuram']:
            self.assertIn(name, answer)
        self.assertNotIn('Hampi', answer)

    def test_unknown_input_falls_back_honestly(self):
        reply = ask('asdfgh qwerty')
        self.assertIn("couldn't match", reply['answer'])
        self.assertLess(reply['confidence'], 0.5)


class TripPlans(unittest.TestCase):
    def test_trip_from_delhi_starts_in_delhi_and_fits_the_days(self):
        answer = ask('plan a 5 day trip from Delhi')['answer']
        first_day = answer.splitlines()[1]
        self.assertIn('Delhi', first_day)
        self.assertIn('Red Fort', first_day)  # same-city sites are one stop
        self.assertNotRegex(answer, r'Days? [6-9]')

    def test_theme_trip_only_uses_matching_sites(self):
        answer = ask('plan a 6 day temple trip from chennai')['answer']
        self.assertIn('Mahabalipuram', answer)
        self.assertNotIn('Golconda', answer)

    def test_every_site_can_start_a_trip(self):
        for loc in BOT.locations:
            reply = ask(f'Plan a 3-day trip from {loc.name}', session='trip-' + loc.id)
            self.assertIn(loc.name, reply['answer'].splitlines()[1], loc.name)


if __name__ == '__main__':
    unittest.main()
