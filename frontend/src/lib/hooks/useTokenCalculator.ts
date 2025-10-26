// useTokenCalculator.ts
import { useMemo } from "react";
import { calculateTokenDistribution } from "../utils";

export function useTokenCalculator(amount: number) {
  return useMemo(() => {
    const distribution = calculateTokenDistribution(amount);
    
    return {
      total: amount,
      toCreator: distribution.toCreator,
      toGovernment: distribution.toGovernment,
      burned: distribution.burned,
      breakdown: [
        { label: "To Creator", value: distribution.toCreator, percentage: 60 },
        { label: "To Government", value: distribution.toGovernment, percentage: 30 },
        { label: "Burned", value: distribution.burned, percentage: 10 },
      ],
    };
  }, [amount]);
}