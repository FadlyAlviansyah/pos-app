<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Transaction;
use App\Models\TransactionItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class ReportController extends Controller
{
    /**
     * Return sales report summary, daily breakdown, payment breakdown, and top products for a date range.
     */
    public function summary(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
        ]);

        $startDate = isset($validated['start_date'])
            ? Carbon::parse($validated['start_date'])->startOfDay()
            : Carbon::today()->subDays(29)->startOfDay();
        $endDate = isset($validated['end_date'])
            ? Carbon::parse($validated['end_date'])->endOfDay()
            : Carbon::today()->endOfDay();

        $baseQuery = Transaction::query()
            ->whereIn('status', ['completed', 'paid'])
            ->whereBetween('transacted_at', [$startDate, $endDate]);

        $totals = (clone $baseQuery)
            ->selectRaw('COUNT(*) as transaction_count, COALESCE(SUM(subtotal), 0) as gross_sales, COALESCE(SUM(discount), 0) as total_discount, COALESCE(SUM(tax), 0) as total_tax, COALESCE(SUM(total), 0) as net_sales')
            ->first();

        $daily = (clone $baseQuery)
            ->select(
                DB::raw('DATE(transacted_at) as period'),
                DB::raw('COUNT(*) as transaction_count'),
                DB::raw('SUM(subtotal) as gross_sales'),
                DB::raw('SUM(discount) as total_discount'),
                DB::raw('SUM(total) as net_sales'),
            )
            ->groupBy('period')
            ->orderByDesc('period')
            ->get();

        $paymentBreakdown = (clone $baseQuery)
            ->select(
                'payment_method',
                DB::raw('COUNT(*) as transaction_count'),
                DB::raw('SUM(total) as total_amount'),
            )
            ->groupBy('payment_method')
            ->get();

        $topProducts = TransactionItem::query()
            ->select(
                'product_id',
                'product_name',
                'sku',
                DB::raw('SUM(quantity) as quantity_sold'),
                DB::raw('SUM(subtotal) as revenue'),
            )
            ->whereHas('transaction', function ($query) use ($startDate, $endDate): void {
                $query->whereIn('status', ['completed', 'paid'])
                    ->whereBetween('transacted_at', [$startDate, $endDate]);
            })
            ->groupBy('product_id', 'product_name', 'sku')
            ->orderByDesc('quantity_sold')
            ->limit(10)
            ->get();

        return response()->json([
            'period' => [
                'start_date' => $startDate->toDateString(),
                'end_date' => $endDate->toDateString(),
            ],
            'summary' => [
                'transaction_count' => (int) ($totals?->transaction_count ?? 0),
                'gross_sales' => (float) ($totals?->gross_sales ?? 0),
                'total_discount' => (float) ($totals?->total_discount ?? 0),
                'total_tax' => (float) ($totals?->total_tax ?? 0),
                'net_sales' => (float) ($totals?->net_sales ?? 0),
            ],
            'daily' => $daily,
            'payment_breakdown' => $paymentBreakdown,
            'top_products' => $topProducts,
        ]);
    }
}
