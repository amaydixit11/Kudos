"use client"

import { Card } from "@/components/ui/card"
import { useBalance } from "@/lib/queries/hooks/useTokens"
import { Skeleton } from "@/components/ui/skeleton"
import { Zap } from "lucide-react"

export function BalanceCard() {
  const { data: balance, isLoading } = useBalance()

  if (isLoading) {
    return <Skeleton className="h-32 rounded-lg" />
  }

  return (
    <Card className="p-6 bg-gradient-to-br from-primary/10 to-accent/10 border-primary/20">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted mb-2">Your Balance</p>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-bold text-primary">{balance?.token_balance?.toFixed(1)}</span>
            <span className="text-muted">tokens</span>
          </div>
        </div>
        <Zap className="w-12 h-12 text-primary opacity-20" />
      </div>
    </Card>
  )
}
