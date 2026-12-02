import unittest
from unittest.mock import Mock

from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from requests.exceptions import ConnectionError
from spotipy.exceptions import SpotifyException

from app.api.middlewares.exception import ExceptionHandlerMiddleware
from app.services.track.service import get_track, search_tracks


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


class SearchTracksTests(unittest.TestCase):
    def test_makes_one_spotify_request_for_search(self) -> None:
        spotify = Mock()
        spotify.search.return_value = {
            "tracks": {
                "items": [
                    {
                        "album": {
                            "images": [{"url": "https://example.com/cover.jpg"}],
                            "name": "Album",
                            "release_date": "2024-01-01",
                        },
                        "artists": [{"name": "Artist"}],
                        "external_urls": {"spotify": f"https://open.spotify.com/track/{index}"},
                        "id": str(index),
                        "name": "Song",
                    }
                    for index in range(10)
                ],
                "total": 1001,
            }
        }

        tracks = search_tracks(spotify, "query")

        self.assertEqual(len(tracks), 10)
        spotify.search.assert_called_once_with("query", limit=10, offset=0, type="track")

    def test_maps_spotify_bad_request(self) -> None:
        spotify = Mock()
        spotify.search.side_effect = SpotifyException(400, -1, "url:\nInvalid search limit")

        with self.assertRaises(HTTPException) as raised:
            search_tracks(spotify, "query")

        self.assertEqual(raised.exception.status_code, 400)
        self.assertEqual(raised.exception.detail, "Spotify rejected the request: Invalid search limit")

    def test_maps_spotify_rate_limit_and_retry_after(self) -> None:
        spotify = Mock()
        spotify.search.side_effect = SpotifyException(429, -1, "Rate limited", headers={"Retry-After": "5"})

        with self.assertRaises(HTTPException) as raised:
            search_tracks(spotify, "query")

        self.assertEqual(raised.exception.status_code, 429)
        self.assertEqual(raised.exception.headers, {"Retry-After": "5"})

    def test_maps_spotify_connection_failure(self) -> None:
        spotify = Mock()
        spotify.search.side_effect = ConnectionError("connection refused")

        with self.assertRaises(HTTPException) as raised:
            search_tracks(spotify, "query")

        self.assertEqual(raised.exception.status_code, 502)
        self.assertEqual(raised.exception.detail, "Unable to connect to Spotify.")


class ExceptionMiddlewareTests(unittest.TestCase):
    def test_preserves_retry_after_header(self) -> None:
        app = FastAPI()
        app.add_middleware(ExceptionHandlerMiddleware)

        @app.get("/rate-limited")
        def rate_limited() -> None:
            raise HTTPException(status_code=429, detail="Spotify rate limit reached.", headers={"Retry-After": "5"})

        response = TestClient(app).get("/rate-limited")

        self.assertEqual(response.status_code, 429)
        self.assertEqual(response.headers["Retry-After"], "5")
        self.assertEqual(response.json()["detail"], "Spotify rate limit reached.")


if __name__ == "__main__":
    unittest.main()
