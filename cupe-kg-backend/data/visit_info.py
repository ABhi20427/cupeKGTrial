# data/visit_info.py
"""Practical visiting details for each site, merged into the location data at load time.

best_months: months (1-12) with the most comfortable weather.
closed_on:   weekdays the main monument is shut ("Monday" ... "Sunday").
opening_hours / note: short, traveller-facing text.

Timings change; the frontend always tells visitors to confirm before they go.
"""

OCT_MAR = [10, 11, 12, 1, 2, 3]
NOV_FEB = [11, 12, 1, 2]
OCT_FEB = [10, 11, 12, 1, 2]
TEMPLE_BREAK = "The temple closes for a few hours around midday; go early morning or late afternoon."

VISIT_INFO = {
    "taj-mahal": {"best_months": OCT_MAR, "closed_on": ["Friday"],
                  "opening_hours": "Sunrise to sunset",
                  "note": "Arrive at sunrise for soft light and the shortest queues."},
    "hampi": {"best_months": OCT_FEB, "closed_on": [],
              "opening_hours": "Monuments open sunrise to sunset",
              "note": "The ruins spread over 25 km²; hire a bicycle or auto-rickshaw."},
    "khajuraho": {"best_months": OCT_MAR, "closed_on": [],
                  "opening_hours": "Sunrise to sunset"},
    "ajanta": {"best_months": [7, 8, 9, 10, 11, 12, 1, 2, 3], "closed_on": ["Monday"],
               "opening_hours": "9:00 to 17:30",
               "note": "In the monsoon the Waghur gorge waterfalls are at their best."},
    "ellora": {"best_months": [7, 8, 9, 10, 11, 12, 1, 2, 3], "closed_on": ["Tuesday"],
               "opening_hours": "6:00 to 18:00"},
    "golden-temple": {"best_months": OCT_MAR, "closed_on": [],
                      "opening_hours": "Open around the clock",
                      "note": "Cover your head and remove your shoes before entering."},
    "goa-churches": {"best_months": NOV_FEB, "closed_on": [],
                     "opening_hours": "9:00 to 18:30 (services on Sunday mornings)"},
    "qutub-minar": {"best_months": OCT_MAR, "closed_on": [],
                    "opening_hours": "7:00 to 17:00"},
    "sanchi-stupa": {"best_months": OCT_MAR, "closed_on": [],
                     "opening_hours": "Sunrise to sunset (site museum closed on Fridays)"},
    "jaipur": {"best_months": OCT_MAR, "closed_on": [],
               "opening_hours": "Amber Fort 8:00 to 17:30"},
    "bodh-gaya": {"best_months": OCT_MAR, "closed_on": [],
                  "opening_hours": "Mahabodhi Temple 5:00 to 21:00"},
    "varanasi": {"best_months": OCT_MAR, "closed_on": [],
                 "opening_hours": "Ghats always open; Ganga Aarti at Dashashwamedh every evening"},
    "madurai": {"best_months": OCT_MAR, "closed_on": [],
                "opening_hours": "5:00 to 12:30 and 16:00 to 21:30", "note": TEMPLE_BREAK},
    "amritsar": {"best_months": OCT_MAR, "closed_on": [],
                 "opening_hours": "Golden Temple open around the clock",
                 "note": "The Attari–Wagah border ceremony takes place every evening."},
    "konark": {"best_months": OCT_MAR, "closed_on": [],
               "opening_hours": "6:00 to 20:00"},
    "udaipur": {"best_months": [9, 10, 11, 12, 1, 2, 3], "closed_on": [],
                "opening_hours": "City Palace 9:30 to 17:30"},
    "mahabalipuram": {"best_months": NOV_FEB, "closed_on": [],
                      "opening_hours": "6:00 to 18:00"},
    "mysore-palace": {"best_months": OCT_FEB, "closed_on": [],
                      "opening_hours": "10:00 to 17:30",
                      "note": "The palace is lit by about 100,000 bulbs on Sunday evenings and during Dasara."},
    "belur-halebidu": {"best_months": OCT_MAR, "closed_on": [],
                       "opening_hours": "7:30 to 19:30"},
    "rishikesh": {"best_months": [2, 3, 4, 9, 10, 11], "closed_on": [],
                  "opening_hours": "Ganga Aarti at Triveni Ghat and Parmarth Niketan every evening"},
    "thanjavur": {"best_months": OCT_MAR, "closed_on": [],
                  "opening_hours": "6:00 to 12:30 and 16:00 to 20:30", "note": TEMPLE_BREAK},
    "kanchipuram": {"best_months": OCT_MAR, "closed_on": [],
                    "opening_hours": "Most temples 6:00 to 12:30 and 16:00 to 20:30", "note": TEMPLE_BREAK},
    "chidambaram": {"best_months": OCT_MAR, "closed_on": [],
                    "opening_hours": "6:00 to 12:00 and 17:00 to 22:00", "note": TEMPLE_BREAK},
    "thiruvannamalai": {"best_months": NOV_FEB, "closed_on": [],
                        "opening_hours": "5:30 to 12:30 and 15:30 to 21:30",
                        "note": "Karthigai Deepam (Nov–Dec) draws very large crowds."},
    "puri": {"best_months": OCT_MAR, "closed_on": [],
             "opening_hours": "Jagannath Temple 5:00 to midnight",
             "note": "Only Hindus may enter the Jagannath Temple; others can view it from the Raghunandan Library roof."},
    "sundarbans": {"best_months": [9, 10, 11, 12, 1, 2, 3], "closed_on": [],
                   "opening_hours": "Boat safaris by day only",
                   "note": "Entry needs a forest permit, usually arranged by your boat operator."},
    "victoria-memorial": {"best_months": OCT_FEB, "closed_on": ["Monday"],
                          "opening_hours": "10:00 to 17:00 (gardens 5:30 to 18:15)"},
    "nalanda": {"best_months": OCT_MAR, "closed_on": [],
                "opening_hours": "9:00 to 17:00 (site museum closed on Fridays)"},
    "patna-golghar": {"best_months": OCT_MAR, "closed_on": [],
                      "opening_hours": ""},
    "badami": {"best_months": OCT_MAR, "closed_on": [],
               "opening_hours": "Sunrise to sunset"},
    "pattadakal": {"best_months": OCT_MAR, "closed_on": [],
                   "opening_hours": "6:00 to 18:00"},
    "warangal-fort": {"best_months": OCT_MAR, "closed_on": [],
                      "opening_hours": "10:00 to 19:00"},
    "rameshwaram": {"best_months": [10, 11, 12, 1, 2, 3, 4], "closed_on": [],
                    "opening_hours": "5:00 to 13:00 and 15:00 to 21:00", "note": TEMPLE_BREAK},
    "tirupati": {"best_months": [9, 10, 11, 12, 1, 2], "closed_on": [],
                 "opening_hours": "Open almost around the clock",
                 "note": "Book a darshan slot online in advance; waits can exceed 10 hours."},
    "lepakshi": {"best_months": OCT_MAR, "closed_on": [],
                 "opening_hours": "6:00 to 18:00"},
    "red-fort": {"best_months": OCT_MAR, "closed_on": ["Monday"],
                 "opening_hours": "9:30 to 16:30",
                 "note": "The evening light-and-sound show tells the fort's story in Hindi and English."},
    "humayuns-tomb": {"best_months": OCT_MAR, "closed_on": [],
                      "opening_hours": "Sunrise to sunset"},
    "india-gate": {"best_months": OCT_MAR, "closed_on": [],
                   "opening_hours": "Open around the clock",
                   "note": "Best after dark, when the arch is lit; the National War Memorial is next door."},
    "lotus-temple": {"best_months": OCT_MAR, "closed_on": ["Monday"],
                     "opening_hours": "9:00 to 17:30 (to 19:00 in summer)",
                     "note": "Silence is kept inside the prayer hall; shoes are left at the entrance."},
    "fatehpur-sikri": {"best_months": OCT_MAR, "closed_on": [],
                       "opening_hours": "Sunrise to sunset",
                       "note": "An easy half-day trip from Agra, about 40 km away."},
    "somnath": {"best_months": OCT_MAR, "closed_on": [],
                "opening_hours": "6:00 to 22:00 (aarti at 7:00, 12:00 and 19:00)",
                "note": "Phones and cameras are not allowed inside; lockers are available."},
    "dwarkadhish": {"best_months": OCT_MAR, "closed_on": [],
                    "opening_hours": "6:30 to 13:00 and 17:00 to 21:30", "note": TEMPLE_BREAK},
    "kanyakumari": {"best_months": OCT_MAR, "closed_on": [],
                    "opening_hours": "Ferry to Vivekananda Rock 8:00 to 16:00",
                    "note": "Reach the shore before dawn for the sunrise over the sea."},
    "birla-mandir": {"best_months": OCT_FEB, "closed_on": [],
                     "opening_hours": "7:00 to 12:00 and 14:00 to 21:00",
                     "note": "Phones and cameras must be deposited before entering."},
    "golconda": {"best_months": OCT_FEB, "closed_on": [],
                 "opening_hours": "9:00 to 17:30",
                 "note": "Stay for the evening sound-and-light show."},
    "charminar": {"best_months": OCT_FEB, "closed_on": [],
                  "opening_hours": "9:30 to 17:30",
                  "note": "Visit Laad Bazaar in the evening, and try haleem during Ramzan."},
    "chittorgarh": {"best_months": OCT_MAR, "closed_on": [],
                    "opening_hours": "9:30 to 17:00",
                    "note": "The fort is large; hire an auto-rickshaw or car to go around it."},
    "jaisalmer": {"best_months": NOV_FEB, "closed_on": [],
                  "opening_hours": "Fort open all day; palace museum 9:00 to 18:00",
                  "note": "Pair it with an evening at the Sam sand dunes."},
    "elephanta": {"best_months": NOV_FEB, "closed_on": ["Monday"],
                  "opening_hours": "9:30 to 17:30",
                  "note": "Ferries leave from the Gateway of India; the last return is around 17:30."},
    "sarnath": {"best_months": OCT_MAR, "closed_on": [],
                "opening_hours": "Sunrise to sunset (museum closed on Fridays)"},
    "rani-ki-vav": {"best_months": OCT_MAR, "closed_on": [],
                    "opening_hours": "8:00 to 18:00"},
    "kaziranga": {"best_months": [11, 12, 1, 2, 3, 4], "closed_on": [],
                  "opening_hours": "Safaris early morning and afternoon",
                  "note": "The park closes during the monsoon, usually May to October."},
}

MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def describe_months(months):
    """[10, 11, 12, 1, 2, 3] -> 'Oct to Mar' (assumes one contiguous, possibly wrapping run)."""
    if not months:
        return ""
    if len(months) >= 12:
        return "All year"
    return f"{MONTH_NAMES[months[0] - 1]} to {MONTH_NAMES[months[-1] - 1]}"


def apply_visit_info(loc_data):
    """Fill visiting fields on a raw location dict, without overriding values it already has."""
    info = VISIT_INFO.get(loc_data.get("id"))
    if not info:
        return loc_data
    merged = dict(loc_data)
    merged.setdefault("best_months", info["best_months"])
    merged.setdefault("closed_on", info["closed_on"])
    merged.setdefault("visit_note", info.get("note", ""))
    if not merged.get("opening_hours") and not merged.get("openingHours"):
        merged["opening_hours"] = info.get("opening_hours", "")
    if not merged.get("best_time_to_visit") and not merged.get("bestTimeToVisit"):
        merged["best_time_to_visit"] = describe_months(info["best_months"])
    return merged
