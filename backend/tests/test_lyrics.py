import unittest

from app.utils.lyrics import adapt_lyrics_to_chordpro


class AdaptLyricsToChordProTests(unittest.TestCase):
    def test_closes_each_block_before_the_next_section(self) -> None:
        lyrics = "[Verse 1]\nVerse lyrics\n[Chorus]\nChorus lyrics"

        chordpro = adapt_lyrics_to_chordpro(lyrics)

        self.assertEqual(
            chordpro,
            "{sov: Verse 1}\nVerse lyrics\n{eov}\n{soc: Chorus}\nChorus lyrics\n{eoc}",
        )

    def test_uses_supported_section_headings_for_non_block_sections(self) -> None:
        lyrics = "[Intro]\nInstrumental lyrics\n[Verse 1]\nVerse lyrics"

        chordpro = adapt_lyrics_to_chordpro(lyrics, "songbookpro")

        self.assertEqual(
            chordpro,
            "{c: Intro}\nInstrumental lyrics\n{sov: Verse 1}\nVerse lyrics\n{eov}",
        )

    def test_uses_songbookpro_bridge_directive(self) -> None:
        chordpro = adapt_lyrics_to_chordpro("[Bridge]\nBridge lyrics", "songbookpro")

        self.assertEqual(chordpro, "{c: Bridge}\nBridge lyrics")

    def test_uses_standard_chordpro_part_directives(self) -> None:
        lyrics = "[Intro]\nInstrumental lyrics\n[Bridge]\nBridge lyrics"

        chordpro = adapt_lyrics_to_chordpro(lyrics, "chordpro")

        self.assertEqual(
            chordpro,
            "{start_of_part: Intro}\nInstrumental lyrics\n{end_of_part}\n{start_of_bridge: Bridge}\nBridge lyrics\n{end_of_bridge}",
        )

    def test_uses_standard_chordpro_verse_and_chorus_directives(self) -> None:
        chordpro = adapt_lyrics_to_chordpro("[Verse 1]\nVerse lyrics\n[Chorus]\nChorus lyrics", "chordpro")

        self.assertEqual(
            chordpro,
            "{start_of_verse: Verse 1}\nVerse lyrics\n{end_of_verse}\n{start_of_chorus: Chorus}\nChorus lyrics\n{end_of_chorus}",
        )

    def test_removes_genius_songtext_preamble_and_recommendations(self) -> None:
        lyrics = """[Songtext zu \"Titel\"]
[Strophe 1]
Verse text
[Pre-Refrain]
Build text
[Refrain]
Chorus text You might also like
Suggested song
Suggested artist
[Post-Refrain]
Reprise text"""

        chordpro = adapt_lyrics_to_chordpro(lyrics)

        self.assertEqual(
            chordpro,
            "{sov: Verse 1}\nVerse text\n{eov}\n{c: Pre-Chorus}\nBuild text\n{soc: Chorus}\nChorus text\n{eoc}\n{c: Post-Chorus}\nReprise text",
        )


if __name__ == "__main__":
    unittest.main()
