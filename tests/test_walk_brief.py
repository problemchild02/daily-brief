"""Offline tests for the audio walk brief and the regulator feed table."""
import json, os, sys, tempfile, unittest
from datetime import datetime, timezone

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import walk_brief as wb

NOW = datetime(2026, 12, 27, 6, 0, tzinfo=timezone.utc)


def story(i, headline, section="legal", source="Live Law", summary="", tags=(), hours=2, priority="medium"):
    pub = datetime.fromtimestamp(NOW.timestamp() - hours * 3600, timezone.utc).isoformat()
    return {"id": f"s{i}", "section": section, "headline": headline, "summary": summary, "source": source,
            "sourceUrl": f"https://e.com/{i}", "publishedAt": pub, "tags": list(tags), "priority": priority}


class WalkBriefTests(unittest.TestCase):
    def test_official_regulator_outranks_a_generic_story(self):
        stories = [story(1, "Court hears a routine bail matter"),
                   story(2, "RBI tightens digital lending norms", source="RBI", tags=["RBI", "official", "regulatory"])]
        out = wb.build(stories, NOW)
        self.assertEqual(out["items"][0]["id"], "s2")

    def test_spoken_text_is_clean_for_a_voice(self):
        s = wb.spoken("SEBI & RBI — ₹1,200 crore fine; 5% stake “sale” https://x.in/a")
        self.assertNotIn("₹", s); self.assertNotIn("%", s); self.assertNotIn("&", s)
        self.assertNotIn("http", s); self.assertNotIn("“", s)
        self.assertIn("1,200 crore rupees", s); self.assertIn("5 percent", s)
        self.assertEqual(wb.spoken("Laptops above ₹1 lakh; NCDRC’s order"), "Laptops above 1 lakh rupees; NCDRC’s order")

    def test_sentences_do_not_break_on_initials_or_end_in_ellipsis(self):
        self.assertEqual(wb._first_sentence("No provision exists under S. 436 of the Code. Next sentence."),
                         "No provision exists under S. 436 of the Code.")
        self.assertNotIn("…", wb.spoken("The petition was not maintainable due to… "))

    def test_caps_items_and_sources_and_drops_duplicates(self):
        stories = [story(i, f"Distinct SEBI order number {i} on listing", source="SEBI", tags=["official"]) for i in range(6)]
        stories += [story(10 + i, f"Supreme Court ruling {i} on arbitration", source="Live Law") for i in range(6)]
        stories.append(story(99, "Supreme Court ruling 0 on arbitration!", source="Bar & Bench"))  # same headline
        out = wb.build(stories, NOW)
        self.assertLessEqual(out["count"], wb.MAX_ITEMS)
        for src in ("SEBI", "Live Law"):
            self.assertLessEqual(sum(1 for it in out["items"] if it["source"] == src), wb.MAX_PER_SOURCE)
        self.assertEqual(len({wb._norm(it["spoken"]) for it in out["items"]}), out["count"])

    def test_sports_and_untagged_business_never_appear(self):
        stories = [story(1, "Team wins the Test by five wickets", section="sports"),
                   story(2, "Stocks rally on earnings", section="business"),
                   story(3, "CBDT extends return deadline", section="business", tags=["regulatory"], source="Google News")]
        out = wb.build(stories, NOW)
        self.assertEqual([it["id"] for it in out["items"]], ["s3"])

    def test_detail_sentence_is_added_but_not_a_restated_headline(self):
        a = wb.spoken_item(story(1, "RBI cuts repo rate", source="RBI", summary="The cut takes effect on Monday. More follows."))
        self.assertEqual(a, "RBI: RBI cuts repo rate. The cut takes effect on Monday.")
        b = wb.spoken_item(story(2, "RBI cuts repo rate", source="RBI", summary="RBI cuts repo rate."))
        self.assertEqual(b, "RBI: RBI cuts repo rate.")

    def test_empty_day_is_still_valid_output(self):
        out = wb.build([], NOW)
        self.assertEqual(out["count"], 0)
        self.assertTrue(out["script"])

    def test_write_produces_json_the_app_can_read(self):
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, "walk-brief.json")
            wb.write([story(1, "SEBI notifies new listing rules", source="SEBI", tags=["official"])], path, NOW)
            data = json.load(open(path, encoding="utf-8"))
            self.assertEqual(data["count"], 1)
            self.assertIn("script", data)


class FeedTableTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import fetch_stories as fs
        cls.fs = fs

    def test_every_entry_unpacks_and_limits_are_positive_ints(self):
        for entry in self.fs.FEEDS:
            url, section, tags, priority, *lim = entry
            self.assertIn(section, self.fs.ALL_SECTIONS)
            self.assertTrue(url.startswith("https://"))
            self.assertLessEqual(len(lim), 1)
            if lim:
                self.assertIsInstance(lim[0], int); self.assertGreater(lim[0], 0)

    def test_known_broken_feeds_are_not_used(self):
        urls = " ".join(e[0] for e in self.fs.FEEDS)
        self.assertNotIn("incometaxindia.gov.in", urls)
        self.assertNotIn("prsindia.org/rss.xml", urls)

    def test_direct_regulator_feeds_come_before_google_news_in_legal(self):
        legal = [e[0] for e in self.fs.FEEDS if e[1] == "legal"]
        first_gn = min(i for i, u in enumerate(legal) if "news.google" in u)
        for host in ("rbi.org.in/pressreleases", "sebi.gov.in", "indiacorplaw.in", "spicyip.com"):
            self.assertLess(next(i for i, u in enumerate(legal) if host in u), first_gn, host)

    def test_regulator_feeds_cannot_fill_the_legal_section_alone(self):
        legal = [e for e in self.fs.FEEDS if e[1] == "legal"]
        cap = lambda e: e[4] if len(e) > 4 else self.fs.section_cap("legal")
        regulators = sum(cap(e) for e in legal if {"regulatory", "official", "legislation"} & set(e[2]))
        courts = sum(cap(e) for e in legal if "livelaw" in e[0] or "barandbench" in e[0])
        self.assertGreaterEqual(courts, 5)
        self.assertLessEqual(regulators + courts, self.fs.section_cap("legal"))

    def test_routine_regulator_notices_are_filtered_but_real_ones_are_not(self):
        noise = self.fs._OFFICIAL_NOISE_RE
        for h in ("Auction of State Government Securities", "Reserve Bank of India – Bulletin Weekly Statistical Supplement – Extract",
                  "General Remittance Advice against: Some Wealth Pvt Ltd"):
            self.assertTrue(noise.search(h), h)
        for h in ("Reserve Bank of India (Payment Systems – Miscellaneous) Directions, 2026",
                  "RBI imposes monetary penalty on a co-operative bank", "SEBI notifies amendments to LODR"):
            self.assertFalse(noise.search(h), h)

    def test_source_labels(self):
        def label(url):
            return next(n for k, n in self.fs.SOURCE_MAP.items() if k in url.lower())
        self.assertEqual(label("https://rbi.org.in/pressreleases_rss.xml"), "RBI")
        self.assertEqual(label("https://rbi.org.in/notifications_rss.xml"), "RBI Notification")
        self.assertEqual(label("https://www.sebi.gov.in/sebirss.xml"), "SEBI")
        self.assertEqual(label("https://indiacorplaw.in/feed/"), "IndiaCorpLaw")
        self.assertEqual(label("https://spicyip.com/feed/"), "SpicyIP")


if __name__ == "__main__":
    unittest.main()
