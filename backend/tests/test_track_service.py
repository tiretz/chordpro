import unittest
from unittest.mock import Mock

from app.services.track.service import get_track


class GetTrackTests(unittest.TestCase):
    def setUp(self) -> None:
        self.genius = Mock()
        self.genius.search_song.return_value = None
        self.spotify = Mock()
        self.spotify.track.return_value = {
            "album": {
                "images": [{"url": "https://example.com/cover.jpg"}],
                "name": "Album",
                "release_date": "2024-01-01",
            },
            "artists": [{"name": "Artist"}],
            "duration_ms": 180000,
            "external_urls": {"spotify": "https://open.spotify.com/track/spotify-id"},
            "id": "spotify-id",
            "name": "Song",
        }
        self.sonovault = Mock()

    def test_includes_sonovault_key_and_tempo(self) -> None:
        self.sonovault.tracks.resolve.return_value = {
            "results": [{"status": "matched", "track": {"bpm": 120.5, "key_musical": "Am"}}]
        }

        track = get_track(self.genius, self.sonovault, self.spotify, "spotify-id")

        self.assertEqual(track.key, "Am")
        self.assertEqual(track.tempo, 120.5)
        self.assertIn("{key: Am}", track.chordpro_body)
        self.assertIn("{tempo: 120.5}", track.chordpro_body)
        self.sonovault.tracks.resolve.assert_called_once_with(input_type="spotify_id", items=["spotify-id"])

    def test_leaves_null_analysis_fields_empty(self) -> None:
        self.sonovault.tracks.resolve.return_value = {
            "results": [{"status": "matched", "track": {"bpm": None, "key_musical": None}}]
        }

        track = get_track(self.genius, self.sonovault, self.spotify, "spotify-id")

        self.assertIsNone(track.key)
        self.assertIsNone(track.tempo)
        self.assertIn("{key: }", track.chordpro_body)
        self.assertIn("{tempo: }", track.chordpro_body)

    def test_leaves_each_null_analysis_field_empty_independently(self) -> None:
        for key, tempo in ((None, 120), ("F#m", None)):
            with self.subTest(key=key, tempo=tempo):
                self.sonovault.tracks.resolve.return_value = {
                    "results": [{"status": "matched", "track": {"bpm": tempo, "key_musical": key}}]
                }

                track = get_track(self.genius, self.sonovault, self.spotify, "spotify-id")

                self.assertEqual(track.key, key)
                self.assertEqual(track.tempo, tempo)
                self.assertIn(f"{{key: {key or ''}}}", track.chordpro_body)
                self.assertIn(f"{{tempo: {tempo if tempo is not None else ''}}}", track.chordpro_body)

    def test_leaves_fields_empty_when_no_sonovault_match_exists(self) -> None:
        self.sonovault.tracks.resolve.return_value = {"results": [{"status": "not_found", "track": None}]}

        track = get_track(self.genius, self.sonovault, self.spotify, "spotify-id")

        self.assertIsNone(track.key)
        self.assertIsNone(track.tempo)
        self.assertIn("{key: }", track.chordpro_body)
        self.assertIn("{tempo: }", track.chordpro_body)


if __name__ == "__main__":
    unittest.main()
