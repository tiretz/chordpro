from collections.abc import Callable
from typing import NoReturn, TypeVar, cast

from dateutil.parser import parse
from fastapi import HTTPException
from langdetect import detect
from lyricsgenius import Genius
from lyricsgenius.types.song import Song
from requests.exceptions import RequestException
from sonovault import SonoVault, SonoVaultError
from spotipy import Spotify
from spotipy.exceptions import SpotifyException
from spotipy.oauth2 import SpotifyOauthError

from app.core.exceptions import BadRequestException, InternalServerErrorException
from app.schemas.track import TrackSchema, SearchTrackSchema
from app.utils.duration import get_duration_in_minutes_and_seconds
from app.utils.lyrics import ChordProFormat, adapt_lyrics_to_chordpro

T = TypeVar("T")


def _raise_spotify_exception(error: SpotifyException) -> NoReturn:
    if error.http_status == 400:
        message: str = error.msg.partition("\n")[2].strip() or "Spotify rejected the request."
        raise HTTPException(status_code=400, detail=f"Spotify rejected the request: {message}") from error

    if error.http_status == 404:
        raise HTTPException(status_code=404, detail="The requested Spotify item was not found.") from error

    if error.http_status == 429:
        retry_after: str | None = error.headers.get("Retry-After")
        detail: str = "Spotify rate limit reached."
        if retry_after:
            detail = f"{detail} Retry after {retry_after} seconds."
        headers: dict[str, str] | None = {"Retry-After": retry_after} if retry_after else None
        raise HTTPException(status_code=429, detail=detail, headers=headers) from error

    if error.http_status in (401, 403):
        raise HTTPException(status_code=502, detail="Spotify authentication or access configuration failed.") from error

    raise HTTPException(status_code=502, detail=f"Spotify API request failed with HTTP {error.http_status}.") from error


def _spotify_request(operation: Callable[[], T]) -> T:
    try:
        return operation()
    except SpotifyException as error:
        _raise_spotify_exception(error)
    except SpotifyOauthError as error:
        raise HTTPException(status_code=502, detail="Spotify authentication failed.") from error
    except RequestException as error:
        raise HTTPException(status_code=502, detail="Unable to connect to Spotify.") from error


def determine_language(lyrics: str | None) -> str:

    if not lyrics:
        return "English"

    language: str = detect(lyrics)

    match (language):

        case "de":
            return "German"

        case "en" | _:
            return "English"


def get_track_chordpro_template(
    title: str | None = None,
    artists: list[str] | None = None,
    album_name: str | None = None,
    time_signature: str | None = None,
    duration: str | None = None,
    lyrics: str | None = None,
    key: str | None = None,
    tempo: float | None = None,
    format: ChordProFormat = "songbookpro",
) -> str:

    language: str = determine_language(lyrics)

    fields = (
        f"{{title: {title or ""}}}",
        f"{{artist: {", ".join(artists) if artists else ""}}}",
        f"{{album: {album_name or ""}}}",
        f"{{key: {key or ''}}}",
        f"{{tempo: {tempo if tempo is not None else ''}}}",
        f"{{time: {time_signature or "4/4"}}}",
        f"{{duration: {duration or "0:00"}}}",
        f"{{midi: PC0.0:0}}",
        f"{{keywords: {language}}}",
        "",
        adapt_lyrics_to_chordpro(lyrics, format) if lyrics else None,
    )

    return "\n".join([x for x in fields if x is not None])


def get_track(genius: Genius, sonovault: SonoVault, spotify: Spotify, id: str, format: ChordProFormat = "songbookpro") -> TrackSchema:
    """Get track data by track ID"""

    track_result: dict = cast(dict, _spotify_request(lambda: spotify.track(track_id=id)))

    try:
        resolution: dict = cast(dict, sonovault.tracks.resolve(input_type="spotify_id", items=[id]))
    except SonoVaultError as error:
        raise HTTPException(status_code=502, detail=f"SonoVault request failed: {error}") from error

    results: list[dict] = resolution.get("results", [])

    if len(results) != 1:
        raise InternalServerErrorException("SonoVault returned an unexpected track resolution.")

    match results[0].get("status"):
        case "matched":
            sonovault_track: dict = results[0].get("track") or {}

            if not sonovault_track:
                raise InternalServerErrorException("SonoVault returned a matched result without track data.")

            key: str | None = sonovault_track.get("key_musical")
            tempo: float | None = sonovault_track.get("bpm")

        case "not_found":
            key = None
            tempo = None

        case "skipped_no_credits":
            raise HTTPException(status_code=429, detail="SonoVault monthly API quota has been exhausted.")

        case _:
            raise HTTPException(status_code=502, detail="SonoVault returned an unexpected track resolution status.")

    genius_result: Song | None = genius.search_song(artist=", ".join([artist["name"] for artist in track_result["artists"]]), title=track_result["name"])

    album_name: str = track_result["album"]["name"]
    artists: list[str] = [artist["name"] for artist in track_result["artists"]]
    duration: str = get_duration_in_minutes_and_seconds(track_result["duration_ms"])
    lyrics: str = genius_result.lyrics if genius_result else ""
    time_signature: str = "4/4"
    title: str = track_result["name"]

    chordpro_body: str = get_track_chordpro_template(title, artists, album_name, time_signature, duration, lyrics, key, tempo, format)

    return TrackSchema(
        album_cover_url=track_result["album"]["images"][0]["url"],
        album_name=album_name,
        album_release_date=parse(track_result["album"]["release_date"]).date(),
        artists=artists,
        chords=[],
        chordpro_body=chordpro_body,
        duration=duration,
        id=track_result["id"],
        key=key,
        lyrics=lyrics,
        mode="",
        spotify_url=track_result["external_urls"]["spotify"],
        tempo=tempo,
        time_signature=time_signature,
        title=title,
    )


def search_tracks(spotify: Spotify, query: str) -> list[SearchTrackSchema]:
    """Spotify search
    https://developer.spotify.com/documentation/web-api/reference/search
    """

    search_query: str = query.strip()
    if not search_query:
        raise BadRequestException("Invalid search parameters!")

    search_results: dict = cast(dict, _spotify_request(lambda: spotify.search(search_query, limit=10, offset=0, type="track")))
    search_result_items: list[dict] = search_results["tracks"]["items"]

    if not search_result_items:
        return []

    tracks: list[SearchTrackSchema] = [
        SearchTrackSchema(
            album_cover_url=item["album"]["images"][0]["url"],
            album_name=item["album"]["name"],
            album_release_date=parse(item["album"]["release_date"]).date(),
            artists=[artist["name"] for artist in item["artists"]],
            id=item["id"],
            spotify_url=item["external_urls"]["spotify"],
            title=item["name"],
        )
        for item in search_result_items
    ]

    return tracks
