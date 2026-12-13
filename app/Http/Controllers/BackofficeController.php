<?php

namespace App\Http\Controllers;

use App\Support\Catalog;
use Illuminate\Contracts\View\View;

/**
 * Sales team and admin screens. Access is checked in the browser
 * (data-require-role on the layout) because the site is static.
 */
class BackofficeController extends Controller
{
    /** The demo salesperson, Marko Babić. */
    private const DEMO_SALESMAN_ID = 2;

    public function salesDashboard(): View
    {
        $mine = self::mine();
        $sales = Catalog::sales()->where('salesman_id', self::DEMO_SALESMAN_ID);

        return view('backoffice.dashboard', [
            'area' => 'sales',
            'stats' => [
                ['label' => 'My cars for sale', 'value' => $mine->where('status', 'available')->count()],
                ['label' => 'Reserved', 'value' => $mine->where('status', 'reserved')->count()],
                ['label' => 'Open orders', 'value' => $sales->where('status', 'requested')->count()],
                ['label' => 'Sold value', 'value' => euro($sales->where('payment_status', 'paid')->sum('total_price'))],
            ],
            'sales' => $sales->take(5),
            // With the backend the browser keeps the logged-in salesperson's five
            'cars' => Catalog::live() ? $mine->sortByDesc('created_at') : $mine->sortByDesc('created_at')->take(5),
        ]);
    }

    public function salesCars(): View
    {
        return view('backoffice.cars', [
            'area' => 'sales',
            'cars' => self::mine()->values(),
        ]);
    }

    public function salesAddCar(): View
    {
        return $this->carForm('sales');
    }

    /** The same form, filled in by the browser from the backend (?id=11). */
    public function salesEditCar(): View
    {
        return $this->carForm('sales', true);
    }

    public function salesOrders(): View
    {
        return view('backoffice.sales', [
            'area' => 'sales',
            'sales' => Catalog::sales()->where('salesman_id', self::DEMO_SALESMAN_ID)->values(),
        ]);
    }

    public function adminDashboard(): View
    {
        $cars = Catalog::cars();
        $sales = Catalog::sales();

        return view('backoffice.dashboard', [
            'area' => 'admin',
            'stats' => [
                ['label' => 'Cars for sale', 'value' => $cars->where('status', 'available')->count()],
                ['label' => 'Reserved', 'value' => $cars->where('status', 'reserved')->count()],
                ['label' => 'Revenue this quarter', 'value' => euro($sales->where('payment_status', 'paid')->sum('total_price'))],
                ['label' => 'Customers', 'value' => Catalog::users()->where('role', 'customer')->count()],
            ],
            'sales' => $sales->take(5),
            'cars' => $cars->take(5),
        ]);
    }

    public function adminCars(): View
    {
        return view('backoffice.cars', ['area' => 'admin', 'cars' => Catalog::cars()]);
    }

    public function adminAddCar(): View
    {
        return $this->carForm('admin');
    }

    public function adminEditCar(): View
    {
        return $this->carForm('admin', true);
    }

    public function adminSales(): View
    {
        return view('backoffice.sales', ['area' => 'admin', 'sales' => Catalog::sales()]);
    }

    public function adminUsers(): View
    {
        return view('backoffice.users', [
            'area' => 'admin',
            'users' => Catalog::users(),
            'roles' => Catalog::roles(),
        ]);
    }

    public function adminExtras(): View
    {
        return view('backoffice.extras', ['area' => 'admin', 'additions' => Catalog::additions()]);
    }

    /** The backend's API request log. Only the browser reads it (GET logs.json, admins only). */
    public function adminLogs(): View
    {
        return view('backoffice.logs', ['live' => Catalog::live()]);
    }

    /**
     * The demo salesperson's cars. With the backend, who is logged in is only known in the
     * browser, so every car is sent and the browser keeps the salesperson's own.
     */
    private static function mine()
    {
        return Catalog::live() ? Catalog::cars() : Catalog::cars()->where('salesman_id', self::DEMO_SALESMAN_ID);
    }

    private function carForm(string $area, bool $edit = false): View
    {
        return view('backoffice.car-form', [
            'area' => $area,
            'edit' => $edit,
            'team' => Catalog::salesTeam(),
            'additions' => Catalog::additions()->where('is_active', true),
        ]);
    }
}
