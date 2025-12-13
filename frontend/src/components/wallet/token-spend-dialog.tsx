"use client"

import { useState } from "react"
import { useSpendTokens, useBalance } from "@/lib/queries/hooks/useTokens"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useToast } from "@/hooks/use-toast"
import { AlertCircle } from "lucide-react"

interface TokenSpendDialogProps {
  targetId: string
  targetType: "post" | "comment"
  onClose: () => void
}

export function TokenSpendDialog({ targetId, targetType, onClose }: TokenSpendDialogProps) {
  const [amount, setAmount] = useState(1)
  const { data: balanceData } = useBalance()
  const { mutate: spendTokens, isPending } = useSpendTokens()
  const { toast } = useToast()

  const balance = balanceData?.token_balance || 0

  const handleSpend = () => {
    if (amount > balance) {
      toast({
        title: "Insufficient balance",
        description: `You only have ${balance.toFixed(2)} tokens`,
        variant: "destructive",
      })
      return
    }

    spendTokens(
      { target_type: targetType, target_id: targetId, amount },
      {
        onSuccess: () => {
          toast({ title: "Tokens spent", description: `You spent ${amount} tokens` })
          onClose()
        },
        onError: (error: any) => {
          toast({
            title: "Error",
            description: error.response?.data?.message || "Failed to spend tokens",
            variant: "destructive",
          })
        },
      },
    )
  }

  return (
    <Card className="p-6 space-y-4">
      <div>
        <h3 className="font-bold text-lg mb-2">Spend Tokens</h3>
        <p className="text-sm text-muted">Support this {targetType} with tokens</p>
      </div>

      <div>
        <div className="flex justify-between items-center mb-3">
          <label className="text-sm font-medium">Amount</label>
          <span className="text-2xl font-bold text-primary">{amount}</span>
        </div>
        <input
          type="range"
          min="1"
          max={Math.min(10, Math.floor(balance))}
          value={amount}
          onChange={(e) => setAmount(Number(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-xs text-muted mt-2">
          <span>1</span>
          <span>{Math.min(10, Math.floor(balance))}</span>
        </div>
      </div>

      <div className="bg-muted p-4 rounded-lg space-y-2 text-sm">
        <div className="flex justify-between">
          <span>Creator (60%):</span>
          <span className="font-semibold text-primary">{(amount * 0.6).toFixed(2)}</span>
        </div>
        <div className="flex justify-between">
          <span>Government (30%):</span>
          <span className="font-semibold text-accent">{(amount * 0.3).toFixed(2)}</span>
        </div>
        <div className="flex justify-between">
          <span>Burned (10%):</span>
          <span className="font-semibold text-muted">{(amount * 0.1).toFixed(2)}</span>
        </div>
      </div>

      {amount > balance && (
        <div className="flex gap-2 p-3 bg-error/10 border border-error/20 rounded-lg text-sm text-error">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>Insufficient balance</span>
        </div>
      )}

      <div className="flex gap-2">
        <Button onClick={onClose} variant="outline" className="flex-1 bg-transparent">
          Cancel
        </Button>
        <Button onClick={handleSpend} disabled={isPending || amount > balance} className="flex-1">
          {isPending ? "Spending..." : `Spend ${amount} Tokens`}
        </Button>
      </div>
    </Card>
  )
}
