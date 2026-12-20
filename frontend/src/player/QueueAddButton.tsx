import { IconButton } from "@chakra-ui/react";
import { ListCheck, ListPlus } from "../components/Icons";
import { usePlayer } from "./store";

export function QueueAddButton({
  trackId,
  title,
  disabled,
  onAdd,
}: {
  trackId: string;
  title: string;
  disabled: boolean;
  onAdd: () => void;
}) {
  const queued = usePlayer(
    (state) =>
      state.track?.id === trackId ||
      state.history.some((item) => item.id === trackId) ||
      state.queue.some((item) => item.id === trackId),
  );
  return (
    <IconButton
      aria-label={`${queued ? "Queued" : "Add to queue"}: ${title}`}
      title={queued ? "再生中またはキューに追加済み" : "キューに追加"}
      variant="ghost"
      rounded="full"
      disabled={disabled || queued}
      onClick={onAdd}
    >
      {queued ? <ListCheck size={18} /> : <ListPlus size={18} />}
    </IconButton>
  );
}
