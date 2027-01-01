import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { deleteWeight, getWeights, saveWeight } from "./api";
import { useEmail } from "./auth";

export const useWeights = () => useQuery({ queryKey: ["weights", useEmail()], queryFn: getWeights });

export const useWeightChanges = () => {
  const client = useQueryClient();
  const queryKey = ["weights", useEmail()];
  const refresh = () => client.invalidateQueries({ queryKey });
  return {
    save: useMutation({
      mutationFn: saveWeight,
      onSuccess: () => {
        toast.success("Body weight saved");
        return refresh();
      },
      onError: (error) => toast.error(`Not saved. ${error.message}`),
    }),
    remove: useMutation({
      mutationFn: deleteWeight,
      onSuccess: refresh,
      onError: (error) => toast.error(`Not removed. ${error.message}`),
    }),
  };
};
