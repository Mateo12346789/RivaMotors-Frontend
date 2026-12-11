<x-layouts.backoffice area="admin" nav="logs" title="Logs">
    <div class="bo-head">
        <div class="stack" style="--stack: var(--space-1)">
            <h1 class="heading">Logs</h1>
            <p class="muted">Every request the backend's API answered: when, what, the result and how long it took. Passwords, tokens and card data are never logged.</p>
        </div>
        @if ($live)
            <button type="button" class="btn btn--secondary" data-logs-refresh><x-icon name="swap" :size="18" /> Refresh</button>
        @endif
    </div>

    @if ($live)
        <div class="bo-filters">
            <div class="chip-row" role="group" aria-label="Result">
                @foreach (['' => 'All', '2xx' => 'Success', '4xx' => 'Refused', '5xx' => 'Errors'] as $key => $label)
                    <button type="button" class="chip" data-log-status="{{ $key }}" aria-pressed="{{ $key === '' ? 'true' : 'false' }}">{{ $label }} <span class="count" data-log-count="{{ $key ?: 'total' }}"></span></button>
                @endforeach
            </div>
            <label class="sr-only" for="log-method">Method</label>
            <select class="select" id="log-method" style="height: var(--control-sm); width: 150px; font-size: 13px" data-log-method>
                <option value="">All methods</option>
                @foreach (['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as $method)
                    <option value="{{ $method }}">{{ $method }}</option>
                @endforeach
            </select>
            <label class="sr-only" for="log-date">Day</label>
            <select class="select" id="log-date" style="height: var(--control-sm); width: 170px; font-size: 13px" data-log-date></select>
            <label class="sr-only" for="log-limit">How many</label>
            <select class="select" id="log-limit" style="height: var(--control-sm); width: 130px; font-size: 13px" data-log-limit>
                <option value="100">Latest 100</option>
                <option value="250">Latest 250</option>
                <option value="500">Latest 500</option>
            </select>
        </div>

        <div class="table-wrap">
            <table class="table">
                <thead>
                    <tr>
                        <th scope="col">Time</th>
                        <th scope="col">Method</th>
                        <th scope="col">Address</th>
                        <th scope="col">Result</th>
                        <th scope="col" class="right">Duration</th>
                        <th scope="col">User</th>
                        <th scope="col">Request ID</th>
                    </tr>
                </thead>
                <tbody data-logs-body></tbody>
            </table>
        </div>
        <p class="caption" data-logs-count></p>
        <div class="empty" data-logs-empty hidden>
            <h2 class="title">No requests match</h2>
            <p class="muted">Try another result, method or day.</p>
        </div>
    @else
        <div class="empty">
            <h2 class="title">Logs come from the backend</h2>
            <p class="muted">This copy of the site runs on sample data without a backend, so there is no request log to show. Run it with Docker to see the backend's log here.</p>
        </div>
    @endif
</x-layouts.backoffice>
