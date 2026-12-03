from re import match, Match, search
from typing import Literal

ChordProFormat = Literal["chordpro", "songbookpro"]


def _is_lyric_section(section_name: str) -> bool:
    section_name_lower: str = section_name.lower()

    return any(marker in section_name_lower for marker in ["verse", "strophe", "chorus", "refrain", "hook", "bridge", "breakdown", "intro", "interlude", "segue", "skit", "solo", "instrumental", "outro"])


def adapt_lyrics_to_chordpro(lyrics: str, format: ChordProFormat = "songbookpro") -> str:
    lyric_lines: list[str] = lyrics.split("\n")
    adapted_lyrics: list[str] = []
    close_tag: str | None = None
    skip_recommendations: bool = False

    for line in lyric_lines:
        line = line.replace("’", "'")

        if not line:
            if close_tag:
                adapted_lyrics.append(close_tag)
                close_tag = None

            if adapted_lyrics and adapted_lyrics[-1]:
                adapted_lyrics.append(line)

            continue

        recommendation_match: Match[str] | None = search(r"You might also like", line, flags=2)

        if recommendation_match:
            lyric_prefix: str = line[: recommendation_match.start()].rstrip()

            if lyric_prefix:
                adapted_lyrics.append(lyric_prefix)

            skip_recommendations = True

            continue

        section_match: Match[str] | None = match(r"\[(.*?)\]", line)
        if skip_recommendations:
            if not section_match or not _is_lyric_section(section_match.group(1)):
                continue

            skip_recommendations = False

        if not adapted_lyrics:
            opening_text: str = section_match.group(1).strip() if section_match else line.strip()
            opening_text_lower: str = opening_text.lower()

            if opening_text_lower.startswith("songtext zu") or opening_text_lower in {"lyrics", "song lyrics"}:
                continue

        if section_match:
            if close_tag:
                adapted_lyrics.append(close_tag)
                close_tag = None

            section_name: str = section_match.group(1).strip()
            match_to_lower: str = section_name.lower()

            if "verse" in match_to_lower or "strophe" in match_to_lower:
                verse_number: Match[str] | None = search(r"\d+", match_to_lower)
                verse_label: str = f"Verse {verse_number.group(0)}" if verse_number else "Verse"
                if format == "songbookpro":
                    adapted_lyrics.append(f"{{sov: {verse_label}}}")
                    close_tag = "{eov}"
                else:
                    adapted_lyrics.append(f"{{start_of_verse: {verse_label}}}")
                    close_tag = "{end_of_verse}"

            elif any(entry in match_to_lower for entry in ["pre-chorus", "pre-refrain"]):
                section_label = "Pre-Chorus"

                if format == "songbookpro":
                    adapted_lyrics.append(f"{{c: {section_label}}}")
                else:
                    adapted_lyrics.append(f"{{start_of_part: {section_label}}}")
                    close_tag = "{end_of_part}"

            elif any(entry in match_to_lower for entry in ["post-chorus", "post-refrain"]):
                section_label = "Post-Chorus"

                if format == "songbookpro":
                    adapted_lyrics.append(f"{{c: {section_label}}}")
                else:
                    adapted_lyrics.append(f"{{start_of_part: {section_label}}}")
                    close_tag = "{end_of_part}"

            elif any(entry in match_to_lower for entry in ["chorus", "refrain", "hook"]):
                if format == "songbookpro":
                    adapted_lyrics.append("{soc: Chorus}")
                    close_tag = "{eoc}"
                else:
                    adapted_lyrics.append("{start_of_chorus: Chorus}")
                    close_tag = "{end_of_chorus}"

            elif any(entry in match_to_lower for entry in ["bridge", "breakdown"]):
                if format == "songbookpro":
                    adapted_lyrics.append("{c: Bridge}")
                else:
                    adapted_lyrics.append("{start_of_bridge: Bridge}")
                    close_tag = "{end_of_bridge}"

            else:
                if "intro" in match_to_lower:
                    section_label: str = "Intro"
                elif "pre-chorus" in match_to_lower:
                    section_label = "Pre-Chorus"
                elif "post-chorus" in match_to_lower:
                    section_label = "Post-Chorus"
                elif any(entry in match_to_lower for entry in ["interlude", "segue", "skit"]):
                    section_label = "Interlude"
                elif any(entry in match_to_lower for entry in ["solo", "instrumental"]):
                    section_label = "Instrumental"
                elif "outro" in match_to_lower:
                    section_label = "Outro"
                else:
                    section_label = section_name

                if format == "songbookpro":
                    adapted_lyrics.append(f"{{c: {section_label}}}")
                else:
                    adapted_lyrics.append(f"{{start_of_part: {section_label}}}")
                    close_tag = "{end_of_part}"

            continue

        adapted_lyrics.append(line)

    if close_tag:
        adapted_lyrics.append(close_tag)

    return "\n".join(adapted_lyrics)
