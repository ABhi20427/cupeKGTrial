"""
List all heritage sites for manual review
"""

import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from data.locations import get_expanded_locations

def list_all_sites():
    locations = get_expanded_locations()

    print("\n" + "="*70)
    print(f"  ALL {len(locations)} HERITAGE SITES - MANUAL REVIEW")
    print("="*70)
    print("\nReview each entry for accuracy. Mark any errors:")
    print("-" * 70)

    for i, loc in enumerate(locations, 1):
        print(f"\n{i}. {loc['name']}")
        print(f"   Dynasty: {loc.get('dynasty', 'N/A')}")
        print(f"   Period: {loc.get('period', 'N/A')}")
        print(f"   Category: {loc.get('category', 'N/A')}")
        print(f"   Location: {loc.get('state', 'N/A')}")
        print(f"   Tags: {', '.join(loc.get('tags', [])[:5])}")

    print("\n" + "="*70)
    print("  ACCURACY CALCULATION")
    print("="*70)
    print("\nAfter review:")
    print(f"  Total sites: {len(locations)}")
    print("  Errors found: ___ (fill in manually)")
    print(f"  Accuracy = ({len(locations)} - errors) / {len(locations)} * 100%")
    print()

if __name__ == "__main__":
    list_all_sites()
