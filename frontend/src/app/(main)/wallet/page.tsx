"use client"

import { useBalance, useTransactions } from "@/lib/queries/hooks/useTokens"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TrendingUp, TrendingDown, Wallet, ArrowUpRight, ArrowDownRight, Coins, Sparkles, Flame } from "lucide-react"
import { formatDistanceToNow } from "date-fns"

export default function WalletPage() {
  const { data: balance, isLoading: isLoadingBalance } = useBalance()
  const { data: historyData, isLoading: isLoadingHistory } = useTransactions()

  if (isLoadingBalance) {
    return (
      <div className="py-8 space-y-4">
        <Skeleton className="h-48 bg-stone-200 border-2 border-stone-300" />
        <Skeleton className="h-80 bg-stone-200 border-2 border-stone-300" />
      </div>
    )
  }

  const transactions = historyData?.transactions || []

  return (
    <div className="py-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-stone-900">Wallet</h1>
        <p className="text-stone-500 mt-1">Manage your tokens and view history</p>
      </div>

      {/* Balance Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* Current Balance - Hero Card */}
        <Card className="p-6 bg-indigo-600 border-2 border-stone-900 neo-shadow md:col-span-1">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-indigo-100 text-sm font-medium mb-1">Current Balance</p>
              <p className="text-4xl font-black text-white">{balance?.token_balance?.toFixed(1)}</p>
              <p className="text-indigo-200 text-sm mt-1">tokens</p>
            </div>
            <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center border-2 border-indigo-400">
              <Wallet className="w-6 h-6 text-white" />
            </div>
          </div>
        </Card>

        {/* Earned */}
        <Card className="p-6 bg-white border-2 border-stone-900">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-stone-500 text-sm font-medium mb-1">Total Earned</p>
              <p className="text-3xl font-black text-green-600">{balance?.tokens_earned_lifetime?.toFixed(1)}</p>
            </div>
            <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center border-2 border-stone-900">
              <TrendingUp className="w-5 h-5 text-green-600" />
            </div>
          </div>
        </Card>

        {/* Spent */}
        <Card className="p-6 bg-white border-2 border-stone-900">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-stone-500 text-sm font-medium mb-1">Total Spent</p>
              <p className="text-3xl font-black text-amber-600">{balance?.tokens_spent_lifetime?.toFixed(1)}</p>
            </div>
            <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center border-2 border-stone-900">
              <TrendingDown className="w-5 h-5 text-amber-600" />
            </div>
          </div>
        </Card>
      </div>

      {/* Tabs Section */}
      <Card className="p-6 bg-white border-2 border-stone-900">
        <Tabs defaultValue="transactions" className="w-full">
          <TabsList className="grid w-full grid-cols-2 bg-stone-100 border-2 border-stone-900 p-1 rounded-xl mb-6">
            <TabsTrigger 
              value="transactions"
              className="rounded-lg data-[state=active]:bg-indigo-600 data-[state=active]:text-white data-[state=active]:font-bold transition-all font-medium"
            >
              History
            </TabsTrigger>
            <TabsTrigger 
              value="breakdown"
              className="rounded-lg data-[state=active]:bg-indigo-600 data-[state=active]:text-white data-[state=active]:font-bold transition-all font-medium"
            >
              Economy
            </TabsTrigger>
          </TabsList>

          <TabsContent value="transactions" className="space-y-3">
            {isLoadingHistory ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-16 bg-stone-200 border-2 border-stone-300" />
                ))}
              </div>
            ) : transactions.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-stone-100 rounded-2xl flex items-center justify-center mx-auto mb-4 border-2 border-stone-900">
                  <Coins className="w-8 h-8 text-stone-400" />
                </div>
                <p className="text-stone-500 font-medium">No transactions yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {transactions.map((tx: any) => {
                  const createdAt = new Date(tx.created_at)
                  const timeAgo = formatDistanceToNow(createdAt, { addSuffix: true })
                  const isSpent = tx.tokens_spent > 0

                  return (
                    <div
                      key={tx.transaction_id}
                      className="flex justify-between items-center p-4 bg-stone-50 rounded-xl hover:bg-stone-100 transition-colors border-2 border-stone-200"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center border-2 border-stone-900 ${isSpent ? 'bg-amber-100' : 'bg-green-100'}`}>
                          {isSpent ? (
                            <ArrowUpRight className="w-5 h-5 text-amber-600" />
                          ) : (
                            <ArrowDownRight className="w-5 h-5 text-green-600" />
                          )}
                        </div>
                        <div>
                          <p className="font-bold text-stone-900">
                            {isSpent ? "Spent on" : "Received from"} {tx.target_type === "post" ? "Post" : "Comment"}
                          </p>
                          <p className="text-sm text-stone-500">{timeAgo}</p>
                        </div>
                      </div>
                      <p className={`font-black text-lg ${isSpent ? "text-amber-600" : "text-green-600"}`}>
                        {isSpent ? "-" : "+"}
                        {Math.abs(tx.tokens_spent).toFixed(1)}
                      </p>
                    </div>
                  )
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="breakdown" className="space-y-6">
            {/* Distribution Visual */}
            <div>
              <h3 className="text-lg font-bold text-stone-900 mb-4">Token Distribution</h3>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-stone-700 flex items-center gap-2 font-medium">
                      <Sparkles className="w-4 h-4 text-green-600" />
                      Creator Earnings
                    </span>
                    <span className="font-black text-green-600">60%</span>
                  </div>
                  <div className="w-full bg-stone-200 rounded-full h-4 border-2 border-stone-900 overflow-hidden">
                    <div className="bg-green-500 h-full" style={{ width: "60%" }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-stone-700 flex items-center gap-2 font-medium">
                      <Wallet className="w-4 h-4 text-indigo-600" />
                      Government Pool
                    </span>
                    <span className="font-black text-indigo-600">30%</span>
                  </div>
                  <div className="w-full bg-stone-200 rounded-full h-4 border-2 border-stone-900 overflow-hidden">
                    <div className="bg-indigo-500 h-full" style={{ width: "30%" }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-stone-700 flex items-center gap-2 font-medium">
                      <Flame className="w-4 h-4 text-amber-600" />
                      Burned (Deflationary)
                    </span>
                    <span className="font-black text-amber-600">10%</span>
                  </div>
                  <div className="w-full bg-stone-200 rounded-full h-4 border-2 border-stone-900 overflow-hidden">
                    <div className="bg-amber-500 h-full" style={{ width: "10%" }} />
                  </div>
                </div>
              </div>
            </div>

            {/* Economy Info */}
            <Card className="p-5 bg-indigo-50 border-2 border-stone-900">
              <h3 className="font-bold text-stone-900 mb-3 flex items-center gap-2">
                <Coins className="w-5 h-5 text-indigo-600" />
                How Kudos Economy Works
              </h3>
              <ul className="space-y-2 text-sm text-stone-700">
                <li className="flex items-start gap-2">
                  <span className="text-indigo-600 font-bold">•</span>
                  Earn tokens when others support your content
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-600 font-bold">•</span>
                  Spend tokens to support content you love
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-600 font-bold">•</span>
                  First 2 comments per day are free
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-600 font-bold">•</span>
                  First post per day is free
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-600 font-bold">•</span>
                  Receive weekly stipend for being active
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-indigo-600 font-bold">•</span>
                  Token value decays on inactive content
                </li>
              </ul>
            </Card>
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  )
}
