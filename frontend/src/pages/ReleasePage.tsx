import { Badge, Box, Grid, HStack, Heading, IconButton, Link, Stack, Text } from "@chakra-ui/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Disc3, Play } from "../components/Icons";
import { Link as RouterLink, useParams } from "react-router-dom";
import { releaseOptions, trackOptions } from "../api/queries";
import { AudioFormatBadge } from "../components/AudioFormatBadge";
import { ErrorNotice, Loading } from "../components/Feedback";
import { PageHeading } from "../components/PageHeading";
import { CollectionActions } from "../player/CollectionActions";
import { QueueAddButton } from "../player/QueueAddButton";
import { usePlayer } from "../player/store";
import { DetailHeader } from "../components/DetailHeader";
import { useAudioControls } from "../player/PlayerProvider";
import { ArtistCredits } from "../components/ArtistCredits";
import { artistName, formatTime } from "../format";

function TrackActions({
  releaseId,
  trackId,
  title,
}: {
  releaseId: string;
  trackId: string;
  title: string;
}) {
  const client = useQueryClient();
  const { playTrack } = useAudioControls();
  const enqueue = usePlayer((state) => state.enqueue);
  const action = useMutation({
    mutationFn: async (operation: "play" | "add") => {
      const track = await client.fetchQuery(trackOptions(releaseId, trackId));
      if (operation === "play") playTrack(track);
      else enqueue(track);
    },
  });
  return (
    <Stack gap="1">
      <HStack gap="1">
        <QueueAddButton
          trackId={trackId}
          title={title}
          disabled={action.isPending}
          onAdd={() => action.mutate("add")}
        />
        <IconButton
          aria-label={`Play ${title}`}
          variant="ghost"
          rounded="full"
          disabled={action.isPending}
          loading={action.isPending && action.variables === "play"}
          onClick={() => action.mutate("play")}
        >
          <Play size={18} />
        </IconButton>
      </HStack>
      {action.error && (
        <Text role="alert" color="fg.error" textStyle="sm">
          {action.error.message}
        </Text>
      )}
    </Stack>
  );
}

export function ReleasePage() {
  const { releaseId = "" } = useParams();
  const query = useQuery(releaseOptions(releaseId));
  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorNotice error={query.error} retry={() => void query.refetch()} />;
  const release = query.data;
  const totalDurationMs = release.tracks.every((track) => track.durationMs !== null)
    ? release.tracks.reduce((total, track) => total + (track.durationMs ?? 0), 0)
    : null;
  const discs = [...new Set(release.tracks.map((track) => track.discNumber))];
  return (
    <Stack gap="10">
      <Link asChild color="fg.muted">
        <RouterLink to="/" aria-label="Releases" title="リリース一覧に戻る">
          <ArrowLeft size={16} />
        </RouterLink>
      </Link>
      <DetailHeader
        metadata={
          <>
            <Stack
              direction={{ base: "column", md: "row" }}
              align="start"
              color="fg.muted"
              gap={{ base: "2", md: "3" }}
            >
              {release.releaseDate !== null && <Badge>{release.releaseDate}</Badge>}
              <Text textStyle="sm">
                {release.tracks.length} {release.tracks.length === 1 ? "track" : "tracks"}
                {totalDurationMs !== null && ` · ${formatTime(totalDurationMs / 1000)}`}
              </Text>
            </Stack>
            <CollectionActions releaseId={release.id} title={release.title} />
          </>
        }
      >
        <PageHeading title={release.title}>
          <Text textStyle="lg" color="fg.muted">
            <ArtistCredits credits={release.artistCredits} />
          </Text>
        </PageHeading>
      </DetailHeader>
      <Stack gap="6">
        <Heading as="h2" size="xl">
          Tracks
        </Heading>
        {discs.map((disc) => (
          <Stack as="section" aria-label={`Disc ${disc}`} key={disc} gap="0">
            <HStack py="3" color="fg.muted">
              <Disc3 size={18} aria-hidden="true" />
              <Heading as="h3" fontFamily="body" size="sm">
                Disc {disc}
              </Heading>
              <CollectionActions releaseId={release.id} title={release.title} discNumber={disc} />
            </HStack>
            {release.tracks
              .filter((track) => track.discNumber === disc)
              .map((track) => (
                <Grid
                  key={track.id}
                  templateColumns={{
                    base: "auto minmax(0, 1fr) auto",
                    md: "auto minmax(0, 1fr) auto auto",
                  }}
                  templateAreas={{
                    base: '"number title actions" "number metadata actions"',
                    md: '"number title metadata actions"',
                  }}
                  columnGap={{ base: "3", md: "5" }}
                  rowGap="3"
                  px={{ base: "0", md: "3" }}
                  py="5"
                  borderBottomWidth="1"
                  alignItems="center"
                >
                  <Text
                    gridArea="number"
                    color="fg.muted"
                    width={{ base: "5", md: "8" }}
                    textAlign="center"
                    alignSelf={{ base: "start", md: "center" }}
                  >
                    {track.trackNumber}
                  </Text>
                  <Stack gridArea="title" minW="0" gap="1">
                    <Text fontWeight="medium" overflowWrap="anywhere">
                      {track.title}
                    </Text>
                    <Text color="fg.muted" textStyle="sm" overflowWrap="anywhere">
                      {artistName(track.artistCredits)}
                    </Text>
                  </Stack>
                  <HStack gridArea="metadata" gap={{ base: "3", md: "5" }}>
                    <AudioFormatBadge mediaType={track.originalAudioSpec.mediaType} />
                    <Text textStyle="sm" color="fg.muted" fontVariantNumeric="tabular-nums">
                      {track.durationMs === null ? "—" : formatTime(track.durationMs / 1000)}
                    </Text>
                  </HStack>
                  <Box gridArea="actions">
                    <TrackActions
                      releaseId={track.releaseId}
                      trackId={track.id}
                      title={track.title}
                    />
                  </Box>
                </Grid>
              ))}
          </Stack>
        ))}
      </Stack>
    </Stack>
  );
}
