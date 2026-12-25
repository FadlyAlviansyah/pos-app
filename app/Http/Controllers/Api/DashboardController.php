<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\Transaction;
use App\Models\TransactionItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $branchId = $user && $user->isAdmin()
            ? ($request->filled('branch_id') ? $request->integer('branch_id') : null)
            : $user?->branch_id;

        $todayStart = Carbon::today();
        $todayEnd = Carbon::today()->endOfDay();
        $weekStart = Carbon::today()->subDays(6)->startOfDay();

        $todayQuery = Transaction::query()
            ->whereIn('status', ['completed', 'paid'])
            ->whereBetween('created_at', [$todayStart, $todayEnd])
            ->when($branchId !== null, fn ($query) => $query->where('branch_id', $branchId));

        $todaySales = (float) (clone $todayQuery)->sum('total');
        $todayTransactions = (int) (clone $todayQuery)->count();
        $todayItemsSold = (int) TransactionItem::query()
            ->whereHas('transaction', function ($query) use ($todayStart, $todayEnd, $branchId): void {
                $query->whereIn('status', ['completed', 'paid'])
                    ->whereBetween('created_at', [$todayStart, $todayEnd])
                    ->when($branchId !== null, fn ($subQuery) => $subQuery->where('branch_id', $branchId));
            })
            ->sum('quantity');
        $averageOrder = $todayTransactions > 0
            ? round($todaySales / $todayTransactions, 2)
            : 0.0;

        $salesByDate = Transaction::query()
            ->select(DB::raw('DATE(created_at) as sale_date'), DB::raw('SUM(total) as total'))
            ->whereIn('status', ['completed', 'paid'])
            ->where('created_at', '>=', $weekStart)
            ->when($branchId !== null, fn ($query) => $query->where('branch_id', $branchId))
            ->groupBy('sale_date')
            ->pluck('total', 'sale_date');

        $weeklySales = [];
        for ($i = 6; $i >= 0; $i--) {
            $date = Carbon::today()->subDays($i);
            $key = $date->toDateString();
            $weeklySales[] = [
                'date' => $key,
                'day' => $date->translatedFormat('D'),
                'total' => (float) ($salesByDate[$key] ?? 0),
            ];
        }

        $paymentRows = Transaction::query()
            ->select('payment_method', DB::raw('SUM(total) as amount'), DB::raw('COUNT(*) as count'))
            ->whereIn('status', ['completed', 'paid'])
            ->whereBetween('created_at', [$todayStart, $todayEnd])
            ->when($branchId !== null, fn ($query) => $query->where('branch_id', $branchId))
            ->groupBy('payment_method')
            ->get();

        $paymentTotal = max((float) $paymentRows->sum('amount'), 0.0);
        $paymentMethods = $paymentRows->map(function ($row) use ($paymentTotal): array {
            $amount = (float) $row->amount;

            return [
                'method' => $row->payment_method,
                'amount' => $amount,
                'count' => (int) $row->count,
                'percent' => $paymentTotal > 0
                    ? (int) round(($amount / $paymentTotal) * 100)
                    : 0,
            ];
        })->values();

        $recentTransactions = Transaction::query()
            ->with(['user:id,name', 'branch:id,code,name', 'customer:id,name'])
            ->when($branchId !== null, fn ($query) => $query->where('branch_id', $branchId))
            ->latest('created_at')
            ->limit(5)
            ->get();

        $lowStockItems = Product::query()
            ->whereColumn('stock', '<=', 'min_stock')
            ->orderBy('stock')
            ->limit(5)
            ->get(['id', 'sku', 'name', 'stock', 'min_stock']);

        return response()->json([
            'branch_id' => $branchId,
            'summary' => [
                'today_sales' => $todaySales,
                'today_transactions' => $todayTransactions,
                'today_items_sold' => $todayItemsSold,
                'average_order' => $averageOrder,
            ],
            'weekly_sales' => $weeklySales,
            'payment_methods' => $paymentMethods,
            'recent_transactions' => $recentTransactions,
            'low_stock_items' => $lowStockItems,
        ]);
    }
}
