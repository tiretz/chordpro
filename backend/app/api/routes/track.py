from typing import Annotated
from fastapi import APIRouter, Path, Query

from app.core.dependencies import GeniusDep, SonoVaultDep, SpotifyDep
from app.schemas.track import TrackSchema, SearchTrackSchema
from app.services.track import service
from app.utils.lyrics import ChordProFormat

router = APIRouter(prefix="/track", tags=["track"])


@router.get("/template")
def get_track_chordpro_template(*, format: Annotated[ChordProFormat, Query()] = "songbookpro") -> str:
    """Get empty template for track."""

    return service.get_track_chordpro_template(format=format)


@router.get("/search")
def search_tracks(*, spotify: SpotifyDep, query: Annotated[str, Query(min_length=1)]) -> list[SearchTrackSchema]:
    """Search Spotify tracks using its free-text query and supported field filters."""

    return service.search_tracks(spotify, query)


@router.get("/{id}")
def get_track_by_id(*, genius: GeniusDep, sonovault: SonoVaultDep, spotify: SpotifyDep, id: Annotated[str, Path()], format: Annotated[ChordProFormat, Query()] = "songbookpro") -> TrackSchema:
    """Get track by ID."""

    return service.get_track(genius, sonovault, spotify, id, format)
